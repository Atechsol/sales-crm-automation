const BASE = '';

window.API = {
    // Leads
    getLeads: (params = {}) => get('/leads', params),
    getStatusCounts: () => get('/leads/status-counts'),
    getLead: (id) => get(`/leads/${id}`),
    createLead: (data) => post('/leads', data),
    updateLead: (id, data) => patch(`/leads/${id}`, data),
    updateStatus: (id, data) => patch(`/leads/${id}/status`, data),
    getTimeline: (id) => get(`/leads/${id}/timeline`),
    addNote: (id, data) => post(`/leads/${id}/notes`, data),

    // Import
    importFile: (formData) => postForm('/import/file', formData),
    importSheet: (url) => post('/import/sheet', { url }),

    // Reminders
    getReminders: (id) => get(`/leads/${id}/reminders`),
    createReminder: (id, data) => post(`/leads/${id}/reminders`, data),
    updateReminder: (id, rid, data) => patch(`/leads/${id}/reminders/${rid}`, data),
    deleteReminder: (id, rid) => del(`/leads/${id}/reminders/${rid}`),

    // Review
    getReviews: (id) => get(`/leads/${id}/review`),
    createReview: (id, data) => post(`/leads/${id}/review`, data),
    resolveReview: (id, oid, data) => patch(`/leads/${id}/review/${oid}`, data),
};

async function get(path, params = {}) {
    const qs = new URLSearchParams(
        Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ''))
    ).toString();
    const res = await fetch(`${BASE}${path}${qs ? '?' + qs : ''}`);
    if (!res.ok) throw await res.json();
    return res.json();
}

async function post(path, data) {
    const res = await fetch(`${BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw await res.json();
    return res.json();
}

async function patch(path, data) {
    const res = await fetch(`${BASE}${path}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw await res.json();
    return res.json();
}

async function del(path) {
    const res = await fetch(`${BASE}${path}`, { method: 'DELETE' });
    if (!res.ok) throw await res.json();
    return res.ok;
}

async function postForm(path, formData) {
    const res = await fetch(`${BASE}${path}`, { method: 'POST', body: formData });
    if (!res.ok) throw await res.json();
    return res.json();
}