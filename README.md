# ImageResize - Image Resizing API

A modern image resizing service built with Astro and Sharp, providing an API to resize images from URLs.

## Features

- 🚀 Built with Astro for optimal performance
- 🖼️ Resize images with customizable dimensions
- 📐 Maintain aspect ratio when only width or height is specified
- 🎭 Mask images with shapes (ellipse, rounded, heart, triangle, hexagon, octagon)
- 🔄 Support for multiple formats (JPEG, PNG, WebP)
- 🎨 Modern, responsive UI
- ☁️ Ready for deployment on Vercel

## API Usage

### Endpoint

```text
GET /api/resize
```

### Parameters

| Parameter | Type | Default | Description |
| --------- | ---- | ------- | ----------- |
| `url` | string | `https://picsum.photos/800/600` | The image URL to resize |
| `width` | number | original width | Target width (optional) |
| `height` | number | original height | Target height (optional) |
| `format` | string | input format | Output format (jpeg, png, webp) |
| `mask` | string | none | Optional shape mask: `ellipse`, `rounded`, `heart`, `triangle`, `hexagon`, `octagon` |
| `crop` | string | none | Pixels to cut per side, e.g. `left=10,bottom=20` (`left`, `top`, `right`, `bottom`). Applied before resizing |
| `preserveRatio` | boolean | `false` | Crop extra pixels to keep the original aspect ratio. No effect when all four sides are given |

### Example Usage

```bash
# Resize to specific dimensions
curl "http://localhost:4321/api/resize?url=https://picsum.photos/800/600&width=400&height=300"

# Resize width only (maintain aspect ratio)
curl "http://localhost:4321/api/resize?url=https://picsum.photos/800/600&width=400"

# Resize height only (maintain aspect ratio)
curl "http://localhost:4321/api/resize?url=https://picsum.photos/800/600&height=300"

# Convert to PNG
curl "http://localhost:4321/api/resize?url=https://picsum.photos/800/600&width=400&format=png"

# Apply a heart mask with transparency (use png or webp)
curl "http://localhost:4321/api/resize?url=https://picsum.photos/800/600&width=400&format=png&mask=heart"

# Return original image (no dimensions specified)
curl "http://localhost:4321/api/resize?url=https://picsum.photos/800/600"
```

When neither `width` nor `height` is provided, the original image is returned at its original dimensions. When `format` is omitted, the output keeps the input image's format.

Masked areas are transparent in PNG and WebP output. If JPEG is requested together with a mask, the API returns PNG so transparency is preserved.

## Development

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
npm install
```

### Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:4321`

### Build

```bash
npm run build
```

### Preview

```bash
npm run preview
```

## Deployment

This project is configured for deployment on Vercel with the `@astrojs/vercel` adapter.

### Deploy to Vercel

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Deploy automatically

The API routes will be available as serverless functions on Vercel.

## Project Structure

```text
src/
├── pages/
│   ├── index.astro          # Main documentation page
│   ├── resize.astro         # Redirects to /api/resize
│   └── api/
│       └── resize.ts        # Image resizing API endpoint
├── components/              # Astro components (if any)
└── layouts/                 # Layout components (if any)
```

## Technologies Used

- [Astro](https://astro.build/) - Web framework
- [@astrojs/vercel](https://docs.astro.build/en/guides/integrations-guide/vercel/) - Vercel adapter
- [Sharp](https://sharp.pixelplumbing.com/) - High-performance image processing

## License

ISC
