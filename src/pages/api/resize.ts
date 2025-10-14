import type { APIRoute } from 'astro';
import sharp from 'sharp';

export const GET: APIRoute = async ({ request }) => {
    const url = new URL(request.url);
    const query = url.searchParams;
    
    const imageUrl = query.get('url');
    const width = parseInt(query.get('width') || '0');
    const height = parseInt(query.get('height') || '0');
    const format = query.get('format') || 'jpeg';
    
    if (!imageUrl) {
        return new Response('Error: url parameter is required', { status: 400 });
    }
    
    try {
        let imageBuffer: Buffer;
        let contentType = 'image/jpeg';
        
        // Check if the URL is a data URL
        if (imageUrl.startsWith('data:')) {
            try {
                // Log the first 100 chars of the data URL for debugging
                console.log('Data URL prefix:', imageUrl.substring(0, 100));
                
                // Try without decoding first (query params might already be decoded)
                let dataUrlToProcess = imageUrl;
                
                // Parse data URL
                let matches = dataUrlToProcess.match(/^data:([^;]+);base64,(.+)$/);
                
                // If that didn't work, try decoding
                if (!matches) {
                    console.log('Trying with decodeURIComponent');
                    dataUrlToProcess = decodeURIComponent(imageUrl);
                    matches = dataUrlToProcess.match(/^data:([^;]+);base64,(.+)$/);
                }
                
                if (!matches) {
                    return new Response(`Error: Invalid data URL format. Received: ${imageUrl.substring(0, 100)}...`, { status: 400 });
                }
                
                contentType = matches[1];
                // Clean up base64 data (remove any whitespace)
                const base64Data = matches[2].replace(/\s/g, '');
                
                console.log('Content type:', contentType);
                console.log('Base64 data length:', base64Data.length);
                console.log('First 50 chars of base64:', base64Data.substring(0, 50));
                
                // Decode base64 to buffer
                imageBuffer = Buffer.from(base64Data, 'base64');
                
                console.log('Buffer length:', imageBuffer.length);
                console.log('Buffer first bytes:', imageBuffer.slice(0, 8).toString('hex'));
                
                // Validate that we got valid image data
                if (imageBuffer.length === 0) {
                    return new Response('Error: Empty image data in data URL', { status: 400 });
                }
            } catch (error) {
                console.error('Data URL parsing error:', error);
                return new Response(`Error: Failed to parse data URL - ${error instanceof Error ? error.message : 'Unknown error'}`, { status: 400 });
            }
        } else {
            // Fetch the original image from URL
            const response = await fetch(imageUrl);
            
            if (!response.ok) {
                return new Response(`Error fetching image: ${response.statusText}`, { status: response.status });
            }

            const arrayBuffer = await response.arrayBuffer();
            imageBuffer = Buffer.from(arrayBuffer);
            contentType = response.headers.get('content-type') || 'image/jpeg';
        }
        
        // If no dimensions specified, return original image
        if (!width && !height) {
            return new Response(imageBuffer.buffer.slice(
                imageBuffer.byteOffset,
                imageBuffer.byteOffset + imageBuffer.byteLength
            ) as ArrayBuffer, {
                status: 200,
                headers: {
                    'Content-Type': contentType,
                    'Cache-Control': 'public, max-age=3600'
                }
            });
        }
        
        // Process with Sharp
        let sharpInstance = sharp(imageBuffer);
        
        // Get original metadata
        const metadata = await sharpInstance.metadata();
        
        // Calculate dimensions
        let targetWidth = width;
        let targetHeight = height;
        
        // If only width is provided, calculate height maintaining aspect ratio
        if (width && !height) {
            targetHeight = Math.round((width * metadata.height!) / metadata.width!);
        }
        // If only height is provided, calculate width maintaining aspect ratio
        else if (!width && height) {
            targetWidth = Math.round((height * metadata.width!) / metadata.height!);
        }
        
        // Resize the image
        sharpInstance = sharpInstance.resize(targetWidth, targetHeight, {
            fit: 'inside',
            withoutEnlargement: false
        });
        
        // Convert format if needed
        switch (format.toLowerCase()) {
            case 'png':
                sharpInstance = sharpInstance.png();
                break;
            case 'webp':
                sharpInstance = sharpInstance.webp();
                break;
            case 'jpeg':
            case 'jpg':
            default:
                sharpInstance = sharpInstance.jpeg({ quality: 90 });
                break;
        }
        
        const resizedBuffer = await sharpInstance.toBuffer();
        
        // Generate filename
        let filename: string;
        if (imageUrl.startsWith('data:')) {
            filename = 'image';
        } else {
            filename = imageUrl;
            if (filename.includes('://')) filename = filename.split('://')[1];
            if (filename.endsWith('/')) filename = filename.slice(0, -1);
            if (filename.startsWith('www.')) filename = filename.slice('www.'.length);
            if (filename.includes('.')) filename = filename.split('.').join('_');
            if (filename.includes('/')) filename = filename.split('/').join('-');
        }
        
        const outputContentType = format === 'png' ? 'image/png' : 
                                  format === 'webp' ? 'image/webp' : 'image/jpeg';
        
        return new Response(resizedBuffer.buffer.slice(
            resizedBuffer.byteOffset,
            resizedBuffer.byteOffset + resizedBuffer.byteLength
        ) as ArrayBuffer, {
            status: 200,
            headers: {
                'Content-Type': outputContentType,
                'Content-Disposition': `inline; filename="${filename}_${targetWidth}x${targetHeight}.${format}"`,
                'Cache-Control': 'public, max-age=3600'
            }
        });
    } catch (error) {
        console.error('Error resizing image:', error);
        return new Response(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`, { 
            status: 500 
        });
    }
}; 