const STATUS_ORDER = ['new', 'contacted', 'qualified', 'proposal', 'review', 'won', 'lost'];

function LeadDetail() {
    const { selectedLead, setSelectedLead, refreshLead, addToast } = window.useStore();
    const [timeline, setTimeline] = useState({ status_logs: [], notes: [] });
    const [noteBody, setNoteBody] = useState('');
    const [tab, setTab] = useState('timeline');
    const [updating, setUpdating] = useState(false);
    const [showReview, setShowReview] = useState(false);

    useEffect(() => {
        if (!selectedLead) return;
        setTab('timeline');
        window.API.getTimeline(selectedLead.id).then(setTimeline).catch(() => { });
    }, [selectedLead?.id]);

    if (!selectedLead) return React.createElement('div', { className: 'empty', style: { padding: '80px 24px' } },
        React.createElement('div', { className: 'empty-icon', style: { fontSize: 32, opacity: .3 } }, '←'),
        React.createElement('div', null, 'Select a lead to view details'),
    );

    const lead = selectedLead;

    async function changeStatus(newStatus) {
        if (newStatus === 'lost') { setShowReview(true); return; }
        setUpdating(true);
        try {
            await window.API.updateStatus(lead.id, { status: newStatus, changed_by: 'sales' });
            await refreshLead(lead.id);
            await window.API.getTimeline(lead.id).then(setTimeline);
            addToast('success', 'Status updated', `${lead.name} → ${newStatus}`);
        } catch (e) {
            addToast('error', 'Update failed', e?.detail || '');
        } finally { setUpdating(false); }
    }

    async function submitNote(e) {
        e.preventDefault();
        if (!noteBody.trim()) return;
        try {
            await window.API.addNote(lead.id, { body: noteBody, created_by: 'sales' });
            setNoteBody('');
            await window.API.getTimeline(lead.id).then(setTimeline);
        } catch { addToast('error', 'Could not add note'); }
    }

    const curIdx = STATUS_ORDER.indexOf(lead.status);
    const nextSteps = STATUS_ORDER.slice(curIdx + 1).filter(s => s !== 'lost');

    const allEvents = [
        ...timeline.status_logs.map(l => ({ ...l, _type: 'status' })),
        ...timeline.notes.map(n => ({ ...n, _type: 'note' })),
    ].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    return React.createElement('div', { style: { padding: 20 } },

        React.createElement('div', { className: 'flex items-center justify-between', style: { marginBottom: 16 } },
            React.createElement('div', null,
                React.createElement('div', { style: { fontWeight: 600, fontSize: 15 } }, lead.name),
                React.createElement('div', { style: { color: 'var(--muted)', fontSize: 13, marginTop: 2 } }, lead.company || 'No company'),
            ),
            React.createElement('button', { className: 'btn btn-ghost btn-sm', onClick: () => setSelectedLead(null) }, 'Close'),
        ),

        React.createElement('div', { className: 'card', style: { fontSize: 13 } },
            React.createElement('div', { style: { display: 'grid', gap: 8 } },
                React.createElement('div', { className: 'flex gap-8' },
                    React.createElement('span', { style: { color: 'var(--muted)', minWidth: 60 } }, 'Email'),
                    React.createElement('a', { href: `mailto:${lead.email}`, style: { color: 'var(--text)' } }, lead.email),
                ),
                lead.phone && React.createElement('div', { className: 'flex gap-8' },
                    React.createElement('span', { style: { color: 'var(--muted)', minWidth: 60 } }, 'Phone'),
                    React.createElement('span', null, lead.phone),
                ),
                React.createElement('div', { className: 'flex gap-8' },
                    React.createElement('span', { style: { color: 'var(--muted)', minWidth: 60 } }, 'Source'),
                    React.createElement('span', { className: 'tag' }, lead.source || 'Unknown'),
                ),
                lead.assigned_to && React.createElement('div', { className: 'flex gap-8' },
                    React.createElement('span', { style: { color: 'var(--muted)', minWidth: 60 } }, 'Assigned'),
                    React.createElement('span', null, lead.assigned_to),
                ),
            ),
        ),

        React.createElement('div', { className: 'card' },
            React.createElement('div', { className: 'card-title' }, 'Status'),
            React.createElement('div', { style: { marginBottom: 12 } },
                React.createElement('span', { className: `badge badge-${lead.status}` }, lead.status)
            ),
            React.createElement('div', { className: 'flex gap-8', style: { flexWrap: 'wrap' } },
                nextSteps.map(s =>
                    React.createElement('button', {
                        key: s, className: 'btn btn-ghost btn-sm', disabled: updating,
                        onClick: () => changeStatus(s),
                    }, `Move to ${s}`)
                ),
                lead.status !== 'lost' && lead.status !== 'won' &&
                React.createElement('button', {
                    className: 'btn btn-danger btn-sm', disabled: updating,
                    onClick: () => setShowReview(true),
                }, 'Mark Lost'),
            ),
        ),

        React.createElement('div', { className: 'flex gap-8', style: { marginBottom: 12 } },
            ['timeline', 'reminders'].map(t =>
                React.createElement('button', {
                    key: t, className: `btn btn-ghost btn-sm ${tab === t ? 'active' : ''}`,
                    onClick: () => setTab(t),
                }, t.charAt(0).toUpperCase() + t.slice(1))
            )
        ),

        tab === 'timeline' && React.createElement('div', null,
            React.createElement('div', { className: 'timeline' },
                allEvents.length === 0
                    ? React.createElement('div', { style: { color: 'var(--muted)', fontSize: 13 } }, 'No activity yet')
                    : allEvents.map((ev, i) =>
                        React.createElement('div', { key: i, className: 'tl-item' },
                            React.createElement('div', { className: 'tl-dot', style: { fontSize: 10, fontWeight: 600, color: 'var(--muted)' } },
                                ev._type === 'status' ? ev.to_status.slice(0, 1).toUpperCase() : 'N'
                            ),
                            React.createElement('div', { className: 'tl-content' },
                                React.createElement('div', { className: 'tl-label' },
                                    ev._type === 'status'
                                        ? `${ev.from_status || 'Created'} → ${ev.to_status}`
                                        : ev.body
                                ),
                                React.createElement('div', { className: 'tl-time' },
                                    new Date(ev.created_at).toLocaleString()
                                ),
                                ev.note && React.createElement('div', { className: 'tl-note' }, ev.note),
                            )
                        )
                    )
            ),
            React.createElement('form', { onSubmit: submitNote, style: { marginTop: 12 } },
                React.createElement('textarea', {
                    placeholder: 'Add a note...',
                    value: noteBody,
                    onChange: e => setNoteBody(e.target.value),
                    style: { marginBottom: 8 },
                }),
                React.createElement('button', { type: 'submit', className: 'btn btn-primary btn-sm' }, 'Add Note'),
            )
        ),

        tab === 'reminders' && React.createElement(window.ReminderPanel, { lead }),

        showReview && React.createElement(window.ReviewModal, {
            lead,
            onClose: () => setShowReview(false),
            onDone: async () => {
                setShowReview(false);
                await refreshLead(lead.id);
                await window.API.getTimeline(lead.id).then(setTimeline);
            },
        }),
    );
}

window.LeadDetail = LeadDetail;
