
function App() {
    const { view, setView, leads, selectedLead, fetchLeads, fetchStatusCounts, connectWS } = window.useStore();

    useEffect(() => { connectWS(); fetchLeads(); fetchStatusCounts(); }, []);

    return React.createElement('div', { id: 'root' },
        React.createElement('nav', { className: 'nav' },
            React.createElement('span', { className: 'nav-logo' }, 'LeadCRM'),
            React.createElement('button', {
                className: `nav-btn ${view === 'leads' ? 'active' : ''}`,
                onClick: () => setView('leads'),
            }, `Leads (${leads.length})`),
            React.createElement('button', {
                className: `nav-btn ${view === 'import' ? 'active' : ''}`,
                onClick: () => setView('import'),
            }, 'Import'),
            React.createElement('div', { className: 'nav-right' },
                React.createElement('span', { style: { fontSize: 12, color: 'var(--won)', fontWeight: 500 } }, 'Live'),
            ),
        ),

        React.createElement('div', { className: 'main' },
            React.createElement('div', { className: 'panel' },
                view === 'leads' && React.createElement(window.LeadsTable),
                view === 'import' && React.createElement(window.ImportPanel),
            ),
            view === 'leads' && selectedLead &&
            React.createElement('div', { className: 'sidebar' },
                React.createElement(window.LeadDetail),
            ),
        ),

        React.createElement(window.ToastContainer),
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
    React.createElement(window.StoreProvider, null,
        React.createElement(App)
    )
);