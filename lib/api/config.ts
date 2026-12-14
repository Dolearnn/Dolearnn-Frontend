const DEFAULT_API_URL =
  process.env.NODE_ENV === 'development'
    ? 'http://localhost:4000/api'
    : 'https://dolearnn-backend-oi4r.onrender.com/api';

export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || DEFAULT_API_URL;
