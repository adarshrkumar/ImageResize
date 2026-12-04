export const parameters = [
    'url', 
    'width', 
    'height', 
    'format'
] as const;

export const defaults = {
    url: 'https://picsum.photos/800/600', 
    width: null, 
    height: null, 
    format: 'jpeg'
} as const; 