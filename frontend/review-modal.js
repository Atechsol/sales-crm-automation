
function ReviewModal({ lead, onClose, onDone }) {
    const { addToast } = window.useStore();
    const [form, setForm] = useState({ counter_price: '', revised_terms: '', offer_expiry: '' });
    const [saving, setSaving] = useState(false);
    const [offer, setOffer] = useState(null);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    async function createOffer(e) {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                counter_price: form.counter_price ? Number(form.counter_price) : null,
                revised_terms: form.revised_terms || null,
                offer_expiry: form.offer_expiry ? new Date(form.offer_expiry).toISOString() : null,
            };
            const created = await window.API.createReview(lead.id, payload);
            setOffer(created);
            addToast('info', 'Review offer logged', `${lead.name} moved to Review stage`);
        } catch (e) {
            addToast('error', 'Failed to create offer', e?.detail || '');
        } finally { setSaving(false); }
    }

    async function resolve(accepted) {
        setSaving(true);
        try {
            await window.API.resolveReview(lead.id, offer.id, { accepted });
            addToast(
                accepted ? 'success' : 'error',
                accepted ? '🏆 Deal won!' : 'Lead marked lost',
                lead.name,
            );
            onDone();
        } catch (e) {
            addToast('error', 'Could not resolve', e?.detail || '');
        } finally { setSaving(false); }
    }

    return React.createElement('div', { className: 'modal-overlay', onClick: e => e.target === e.currentTarget && onClose() },
        React.createElement('div', { className: 'modal' },

            React.createElement('div', { className: 'modal-title' }, '🔍 Pre-Loss Review'),
            React.createElement('p', { style: { color: 'var(--muted)', fontSize: 13, marginBottom: 20 } },
                `Before marking ${lead.name} as lost, log any revised offer or terms. The lead moves to Review status while awaiting a decision.`
            ),

            !offer
                ? React.createElement('form', { onSubmit: createOffer },
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Counter / Discounted Price (optional)'),
                        React.createElement('input', {
                            type: 'number', placeholder: '0.00', value: form.counter_price,
                            onChange: e => set('counter_price', e.target.value),
                        }),
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Revised Terms / Notes'),
                        React.createElement('textarea', {
                            placeholder: 'e.g. 20% discount, extended payment terms, additional support included…',
                            value: form.revised_terms,
                            onChange: e => set('revised_terms', e.target.value),
                        }),
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Offer Expiry Date (optional)'),
                        React.createElement('input', {
                            type: 'datetime-local', value: form.offer_expiry,
                            onChange: e => set('offer_expiry', e.target.value),
                        }),
                    ),
                    React.createElement('div', { className: 'modal-actions' },
                        React.createElement('button', { type: 'button', className: 'btn btn-ghost', onClick: onClose }, 'Cancel'),
                        React.createElement('button', { type: 'submit', className: 'btn btn-primary', disabled: saving },
                            saving ? 'Saving…' : 'Log Review Offer'
                        ),
                    ),
                )

                : React.createElement('div', null,
                    React.createElement('div', { className: 'card', style: { background: 'var(--bg3)' } },
                        offer.counter_price && React.createElement('div', { style: { marginBottom: 8 } },
                            '💰 Counter price: ',
                            React.createElement('strong', null, `₹${Number(offer.counter_price).toLocaleString()}`)
                        ),
                        offer.revised_terms && React.createElement('div', { style: { marginBottom: 8 } },
                            '📋 Terms: ', React.createElement('span', { style: { color: 'var(--muted)' } }, offer.revised_terms)
                        ),
                        offer.offer_expiry && React.createElement('div', null,
                            '⏰ Expires: ', new Date(offer.offer_expiry).toLocaleString()
                        ),
                    ),
                    React.createElement('p', { style: { fontSize: 13, color: 'var(--muted)', marginBottom: 16 } },
                        'Did the client accept this offer?'
                    ),
                    React.createElement('div', { className: 'modal-actions' },
                        React.createElement('button', { className: 'btn btn-ghost', onClick: onClose }, 'Keep in Review'),
                        React.createElement('button', {
                            className: 'btn btn-danger', disabled: saving,
                            onClick: () => resolve(false),
                        }, '❌ Rejected — Mark Lost'),
                        React.createElement('button', {
                            className: 'btn btn-success', disabled: saving,
                            onClick: () => resolve(true),
                        }, '✅ Accepted — Mark Won'),
                    ),
                )
        )
    );
}

window.ReviewModal = ReviewModal;