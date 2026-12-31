// Set MYTHIC_DROP_API_URL in a trusted deployment script, or edit this local default.
const config = {
    baseUrl: (window.MYTHIC_DROP_API_URL || 'http://localhost:8080').replace(/\/$/, '')
};
