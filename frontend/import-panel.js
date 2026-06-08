
function ImportPanel() {
    const { addToast, fetchLeads, setView } = window.useStore();
    const [mode, setMode] = useState('file');
    const [sheetUrl, setSheetUrl] = useState('');
    const [dragging, setDragging] = useState(false);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const fileRef = useRef();

    async function handleFile(file) {
        if (!file) return;
        setLoading(true); setResult(null);
        const fd = new FormData();
        fd.append('file', file);
        try {
            const r = await window.API.importFile(fd);
            setResult(r);
            addToast('success', `Imported ${r.imported} leads`, `${r.skipped} skipped`);
            fetchLeads();
        } catch (e) {
            addToast('error', 'Import failed', e?.detail || '');
        } finally { setLoading(false); }
    }

    async function handleSheet(e) {
        e.preventDefault();
        if (!sheetUrl.trim()) return;
        setLoading(true); setResult(null);
        try {
            const r = await window.API.importSheet(sheetUrl.trim());
            setResult(r);
            addToast('success', `Imported ${r.imported} leads from Sheet`, `${r.skipped} skipped`);
            fetchLeads();
        } catch (e) {
            addToast('error', 'Sheet import failed', e?.detail || '');
        } finally { setLoading(false); }
    }

    return React.createElement('div', { style: { maxWidth: 560, margin: '0 auto' } },
        React.createElement('div', { className: 'flex items-center gap-8', style: { marginBottom: 20 } },
            React.createElement('button', { className: 'btn btn-ghost btn-sm', onClick: () => setView('leads') }, '← Back'),
            React.createElement('h1', { className: 'page-title', style: { margin: 0 } }, 'Import Leads'),
        ),

        React.createElement('div', { className: 'flex gap-8', style: { marginBottom: 20 } },
            ['file', 'sheet'].map(m =>
                React.createElement('button', {
                    key: m, className: `btn btn-ghost ${mode === m ? 'active' : ''}`,
                    onClick: () => { setMode(m); setResult(null); },
                }, m === 'file' ? '📁 Excel / CSV' : '📊 Google Sheet')
            )
        ),

        mode === 'file' && React.createElement('div', { className: 'card' },
            React.createElement('div', {
                style: {
                    border: `2px dashed ${dragging ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 8, padding: '48px 24px', textAlign: 'center',
                    transition: 'border .15s', cursor: 'pointer',
                    background: dragging ? 'rgba(108,99,255,.05)' : 'transparent',
                },
                onClick: () => fileRef.current.click(),
                onDragOver: e => { e.preventDefault(); setDragging(true); },
                onDragLeave: () => setDragging(false),
                onDrop: e => {
                    e.preventDefault(); setDragging(false);
                    handleFile(e.dataTransfer.files[0]);
                },
            },
                React.createElement('div', { style: { fontSize: 36, marginBottom: 12 } }, '📂'),
                React.createElement('div', { style: { fontWeight: 600, marginBottom: 6 } }, 'Drop file here or click to browse'),
                React.createElement('div', { style: { color: 'var(--muted)', fontSize: 13 } }, '.xlsx, .xls, .csv supported'),
                React.createElement('div', { style: { color: 'var(--muted)', fontSize: 12, marginTop: 8 } },
                    'Required columns: name, email, company'
                ),
            ),
            React.createElement('input', {
                ref: fileRef, type: 'file', accept: '.xlsx,.xls,.csv',
                style: { display: 'none' },
                onChange: e => handleFile(e.target.files[0]),
            }),
        ),

        mode === 'sheet' && React.createElement('div', { className: 'card' },
            React.createElement('form', { onSubmit: handleSheet },
                React.createElement('div', { className: 'form-group' },
                    React.createElement('label', null, 'Google Sheet URL'),
                    React.createElement('input', {
                        type: 'url',
                        placeholder: 'https://docs.google.com/spreadsheets/d/…',
                        value: sheetUrl,
                        onChange: e => setSheetUrl(e.target.value),
                    }),
                ),
                React.createElement('p', { style: { color: 'var(--muted)', fontSize: 12, marginBottom: 12 } },
                    '⚠ Sheet must be set to "Anyone with the link can view"'
                ),
                React.createElement('button', {
                    type: 'submit', className: 'btn btn-primary', disabled: loading || !sheetUrl.trim(),
                }, loading ? React.createElement('span', { className: 'spin' }, '⟳') : 'Import from Sheet'),
            )
        ),

        loading && React.createElement('div', { style: { textAlign: 'center', padding: 24, color: 'var(--muted)' } },
            React.createElement('span', { className: 'spin', style: { fontSize: 24 } }, '⟳'),
            React.createElement('div', { style: { marginTop: 8 } }, 'Importing leads…'),
        ),

        result && React.createElement('div', { className: 'card', style: { marginTop: 16 } },
            React.createElement('div', { className: 'card-title' }, 'Import Result'),
            React.createElement('div', { className: 'stat-row' },
                React.createElement('div', { className: 'stat' },
                    React.createElement('div', { className: 'stat-num', style: { color: 'var(--won)' } }, result.imported),
                    React.createElement('div', { className: 'stat-label' }, 'Imported'),
                ),
                React.createElement('div', { className: 'stat' },
                    React.createElement('div', { className: 'stat-num', style: { color: 'var(--muted)' } }, result.skipped),
                    React.createElement('div', { className: 'stat-label' }, 'Skipped'),
                ),
                React.createElement('div', { className: 'stat' },
                    React.createElement('div', { className: 'stat-num', style: { color: 'var(--lost)' } }, result.errors?.length || 0),
                    React.createElement('div', { className: 'stat-label' }, 'Errors'),
                ),
            ),
            result.errors?.length > 0 && React.createElement('div', { style: { marginTop: 12 } },
                result.errors.map((err, i) =>
                    React.createElement('div', { key: i, style: { color: 'var(--lost)', fontSize: 12, marginBottom: 4 } }, `• ${err}`)
                )
            )
        ),
    );
}

window.ImportPanel = ImportPanel;