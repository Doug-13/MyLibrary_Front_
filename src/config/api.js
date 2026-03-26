const MODE = 'local'; // 'local' | 'online'

export const API_BASE_URL =
  MODE === 'local'
    ? 'http://192.168.1.59:3000'
    // ? 'http://192.168.150.64:3000'
    : 'https://mylibrary-back-1.onrender.com';


    