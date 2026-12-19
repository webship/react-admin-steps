import { fetchUtils } from 'react-admin';
import simpleRestProvider from 'ra-data-simple-rest';
import { session } from './authProvider';

// The REST API of the test app's server, in the dialect of the simple REST data provider, with the token of the
// session on every call.
const httpClient = (url: string, options: fetchUtils.Options = {}) => {
    const current = session();
    const headers = new Headers(options.headers || { Accept: 'application/json' });
    if (current) headers.set('Authorization', `Bearer ${current.token}`);
    return fetchUtils.fetchJson(url, { ...options, headers });
};

export const dataProvider = simpleRestProvider(import.meta.env.VITE_SIMPLE_REST_URL || '/api', httpClient);
