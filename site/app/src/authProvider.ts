import type { AuthProvider } from 'react-admin';

// The session of the test app: the server (server/server.mjs) checks the password and answers a signed token, kept in
// the browser's local storage with the account (its name and role). The rules of the server decide; canAccess only
// hides what an account may not use.
const KEY = 'webship-test-admin.auth';

type Session = { token: string; identity: { id: string; fullName: string; role: string } };

export const session = (): Session | null => {
    try {
        return JSON.parse(localStorage.getItem(KEY) || 'null');
    } catch {
        return null;
    }
};

const ALLOWED: Record<string, (resource: string, action: string) => boolean> = {
    administrator: () => true,
    editor: resource => resource !== 'authors',
    viewer: (resource, action) => resource !== 'authors' && ['list', 'show', 'export'].includes(action),
};

export const authProvider: AuthProvider = {
    login: async ({ username, password }) => {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(body.message || 'Invalid username or password.');
        }
        localStorage.setItem(KEY, JSON.stringify(body));
    },
    logout: async () => {
        localStorage.removeItem(KEY);
    },
    checkAuth: async () => {
        if (!session()) throw new Error('Please log in.');
    },
    checkError: async error => {
        if (error?.status === 401) {
            localStorage.removeItem(KEY);
            throw new Error('Your session has ended. Please log in again.');
        }
    },
    getIdentity: async () => {
        const current = session();
        if (!current) throw new Error('Please log in.');
        return current.identity;
    },
    getPermissions: async () => session()?.identity.role,
    canAccess: async ({ resource = '', action }) => {
        const role = session()?.identity.role;
        return !!role && !!ALLOWED[role] && ALLOWED[role](resource, action);
    },
};
