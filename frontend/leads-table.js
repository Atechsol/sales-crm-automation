function LeadsTable() {
    const { leads, fetchLeads, loading, selectedLead, setSelectedLead, setView, statusCounts, fetchStatusCounts } = window.useStore();
    const [filters, setFilters] = useState({ status: '', search: '' });

    useEffect(() => {
        fetchLeads(filters);
        fetchStatusCounts();
    }, [filters]);

    const setFilter = (k, v) => setFilters(f => ({ ...f, [k]: v }));

    return React.createElement('div', null,
        React.createElement('div', { className: 'flex items-center justify-between', style: { marginBottom: 16 } },
            React.createElement('h1', { className: 'page-title', style: { margin: 0 } }, 'Leads'),
            React.createElement('button', {
                className: 'btn btn-primary btn-sm',
                onClick: () => setView('import')
            }, '+ Import'),
        ),

        React.createElement('div', { className: 'stat-row' },
            STATUS_ORDER.map(s =>
                React.createElement('div', {
                    key: s, className: 'stat',
                    style: { cursor: 'pointer', borderColor: filters.status === s ? `var(--${s})` : '' },
                    onClick: () => setFilter('status', filters.status === s ? '' : s),
                },
                    React.createElement('div', { className: 'stat-num', style: { color: `var(--${s})` } }, statusCounts[s] || 0),
                    React.createElement('div', { className: 'stat-label' }, s),
                )
            )
        ),

        React.createElement('div', { className: 'filters' },
            React.createElement('input', {
                placeholder: 'Search by name...',
                value: filters.search,
                onChange: e => setFilter('search', e.target.value),
            }),
            React.createElement('select', {
                value: filters.status,
                onChange: e => setFilter('status', e.target.value),
            },
                React.createElement('option', { value: '' }, 'All statuses'),
                STATUS_ORDER.map(s => React.createElement('option', { key: s, value: s }, s)),
            ),
            React.createElement('button', {
                className: 'btn btn-ghost btn-sm',
                onClick: () => { fetchLeads(filters); fetchStatusCounts(); }
            },
                loading ? React.createElement('span', { className: 'spin' }, '|') : 'Refresh'
            ),
        ),

        React.createElement('div', { className: 'table-wrap' },
            React.createElement('table', null,
                React.createElement('thead', null,
                    React.createElement('tr', null,
                        ['Name', 'Company', 'Email', 'Phone', 'Status', 'Assigned', 'Source'].map(h =>
                            React.createElement('th', { key: h }, h)
                        )
                    )
                ),
                React.createElement('tbody', null,
                    leads.length === 0
                        ? React.createElement('tr', null,
                            React.createElement('td', { colSpan: 7 },
                                React.createElement('div', { className: 'empty' },
                                    React.createElement('div', { className: 'empty-icon' }, '—'),
                                    React.createElement('div', null, 'No leads found'),
                                )
                            )
                        )
                        : leads.map(lead =>
                            React.createElement('tr', {
                                key: lead.id,
                                className: selectedLead?.id === lead.id ? 'selected' : '',
                                onClick: () => setSelectedLead(lead),
                            },
                                React.createElement('td', null,
                                    React.createElement('span', { style: { fontWeight: 500 } }, lead.name)
                                ),
                                React.createElement('td', { style: { color: 'var(--muted)' } }, lead.company || '—'),
                                React.createElement('td', { style: { color: 'var(--muted)' } }, lead.email),
                                React.createElement('td', { style: { color: 'var(--muted)' } }, lead.phone || '—'),
                                React.createElement('td', null,
                                    React.createElement('span', { className: `badge badge-${lead.status}` }, lead.status)
                                ),
                                React.createElement('td', { style: { color: 'var(--muted)' } }, lead.assigned_to || '—'),
                                React.createElement('td', null,
                                    lead.source ? React.createElement('span', { className: 'tag' }, lead.source) : '—'
                                ),
                            )
                        )
                )
            )
        )
    );
}

window.LeadsTable = LeadsTable;
