import type { APIRoute } from 'astro';
import sharp from 'sharp';

const MASK_SHAPES: Record<string, (width: number, height: number) => string> = {
    ellipse: () => '<ellipse cx="50" cy="50" rx="50" ry="50" fill="#fff"/>',
    rounded: (width, height) => {
        const radius = Math.min(width, height) * 0.08;
        return `<rect x="0" y="0" width="100" height="100" rx="${(radius / width) * 100}" ry="${(radius / height) * 100}" fill="#fff"/>`;
    },
    heart: () => '<path d="M50 100 C18 75 0 52 0 30 C0 13 13 0 30 0 C40 0 47 5 50 13 C53 5 60 0 70 0 C87 0 100 13 100 30 C100 52 82 75 50 100 Z" fill="#fff"/>',
    triangle: () => '<polygon points="50,0 100,100 0,100" fill="#fff"/>',
    hexagon: () => '<polygon points="50,0 93.3,25 93.3,75 50,100 6.7,75 6.7,25" fill="#fff"/>',
    octagon: () => '<polygon points="29.29,0 70.71,0 100,29.29 100,70.71 70.71,100 29.29,100 0,70.71 0,29.29" fill="#fff"/>'
};
const FORMAT_INFO = new Map(Object.entries(sharp.format));

export const GET: APIRoute = async ({ request }) => {
    const query = new URL(request.url).searchParams;
    
    const imageUrl = query.get('url');

    const width = parseInt(query.get('width') || '0');
    const height = parseInt(query.get('height') || '0');

    let format = query.get('format')?.toLowerCase() ?? null;

    const mask = Object.keys(MASK_SHAPES).find(shape => shape === query.get('mask')?.trim().toLowerCase()) ?? null;

    const crop = new URLSearchParams(query.get('crop')?.toLowerCase().replaceAll(' ', '').replaceAll(',', '&') ?? '');

    if (!imageUrl) return new Response('Error: url parameter is required', { status: 400 });

    try {
        let imageBuffer: Buffer;
        let contentType = 'image/jpeg';
        
        if (imageUrl.startsWith('data:')) {
            // Format: data:image/png;base64,iVBORw0KGgo...
            const base64Index = imageUrl.indexOf('base64,');
            if (base64Index === -1) return new Response('Error: Data URL must contain base64 data', { status: 400 });
            
            imageBuffer = Buffer.from(imageUrl.substring(base64Index + 7), 'base64');
            
            contentType = imageUrl.match(/^data:([^;]+);/)?.[1] ?? contentType;
        }
        else {
            const response = await fetch(imageUrl);
            
            if (!response.ok) return new Response(`Error fetching image: ${response.statusText}`, { status: response.status });

            imageBuffer = Buffer.from(await response.arrayBuffer());
            contentType = response.headers.get('content-type') || 'image/jpeg';
        }
        
        if (!width && !height && !mask && !crop.size) {
            return new Response(new Uint8Array(imageBuffer), {
                status: 200,
                headers: {
                    'Content-Type': contentType,
                    'Cache-Control': 'public, max-age=3600'
                }
            });
        }
        
        let sharpInstance = sharp(imageBuffer);
        
        let metadata = await sharpInstance.metadata();

        if (!format) format = metadata.format && FORMAT_INFO.get(metadata.format)?.output.buffer ? metadata.format : 'jpeg';
        else if (!FORMAT_INFO.get(format)?.output.buffer) format = 'jpeg';
        if (mask && (format === 'jpeg' || format === 'jpg')) format = 'png';

        if (crop.size) {
            let left = Math.max(0, parseInt(crop.get('left') || '0') || 0);
            let top = Math.max(0, parseInt(crop.get('top') || '0') || 0);
            let cropWidth = metadata.width! - left - Math.max(0, parseInt(crop.get('right') || '0') || 0);
            let cropHeight = metadata.height! - top - Math.max(0, parseInt(crop.get('bottom') || '0') || 0);

            if (query.get('preserveRatio') === 'true' && !['left', 'top', 'right', 'bottom'].every(side => crop.has(side)) && cropWidth > 0 && cropHeight > 0) {
                // Extra pixels come from the side not given, or equally from both if neither or both were given
                if (cropWidth * metadata.height! > cropHeight * metadata.width!) {
                    const ratioWidth = Math.max(1, Math.round((cropHeight * metadata.width!) / metadata.height!));
                    if (crop.has('left') === crop.has('right')) left += Math.floor((cropWidth - ratioWidth) / 2);
                    else if (crop.has('right')) left += cropWidth - ratioWidth;
                    cropWidth = ratioWidth;
                }
                else {
                    const ratioHeight = Math.max(1, Math.round((cropWidth * metadata.height!) / metadata.width!));
                    if (crop.has('top') === crop.has('bottom')) top += Math.floor((cropHeight - ratioHeight) / 2);
                    else if (crop.has('bottom')) top += cropHeight - ratioHeight;
                    cropHeight = ratioHeight;
                }
            }

            if (cropWidth > 0 && cropHeight > 0) {
                sharpInstance = sharp(await sharpInstance.extract({ left: left, top: top, width: cropWidth, height: cropHeight }).png().toBuffer());
                metadata = await sharpInstance.metadata();
            }
        }

        if (width || height) sharpInstance = sharpInstance.resize(
            width || Math.round((height * metadata.width!) / metadata.height!),
            height || Math.round((width * metadata.height!) / metadata.width!),
            { fit: 'inside', withoutEnlargement: false }
        );

        // Apply the mask after resizing so the shape uses the final dimensions
        if (mask) {
            const resizedBuffer = await sharpInstance.toBuffer();
            const resizedMetadata = await sharp(resizedBuffer).metadata();
            sharpInstance = sharp(resizedBuffer).composite([{
                input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${resizedMetadata.width!}" height="${resizedMetadata.height!}" viewBox="0 0 100 100" preserveAspectRatio="none">${MASK_SHAPES[mask](resizedMetadata.width!, resizedMetadata.height!)}</svg>`),
                blend: 'dest-in'
            }]);
        }
        
        if (format === 'jpeg' || format === 'jpg') sharpInstance = sharpInstance.jpeg({ quality: 90 });
        else sharpInstance = sharpInstance.toFormat(FORMAT_INFO.get(format) ?? sharp.format.jpeg);
        
        let filename: string;
        if (imageUrl.startsWith('data:')) filename = 'image';
        else {
            filename = imageUrl;
            if (filename.includes('://')) filename = filename.split('://')[1];
            if (filename.endsWith('/')) filename = filename.slice(0, -1);
            if (filename.startsWith('www.')) filename = filename.slice('www.'.length);
            if (filename.includes('.')) filename = filename.split('.').join('_');
            if (filename.includes('/')) filename = filename.split('/').join('-');
        }
        
        const resized = await sharpInstance.toBuffer({ resolveWithObject: true });
        
        return new Response(new Uint8Array(resized.data), {
            status: 200,
            headers: {
                'Content-Type': `image/${resized.info.format}`,
                'Content-Disposition': `inline; filename="${filename}_${resized.info.width}x${resized.info.height}${mask ? `_${mask}` : ''}.${format}"`,
                'Cache-Control': 'public, max-age=3600'
            }
        });
    } catch (error) {
        console.error('Error resizing image:', error);
        return new Response(`Error: ${error instanceof Error ? error.message : 'Unknown error'}${process.env.VERCEL_ENV !== 'production' ? `\n${error instanceof Error ? error.stack : 'Unknown stack'}` : ''}`, { 
            status: 500 
        });
    }
};
