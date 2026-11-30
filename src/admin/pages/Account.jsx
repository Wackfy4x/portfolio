import { useRef, useState } from 'react';
import { api, request } from '../api.js';
import { AIcon } from '../icons.jsx';
import { Button, Card, PageHeader, useConfirm, useToast, formatDate } from '../ui.jsx';

export default function Account({ user, onUserChange, onLoggedOut }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [account, setAccount] = useState({ email: user.email, name: user.name || '' });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState('');
  const fileRef = useRef(null);

  const saveAccount = async e => {
    e.preventDefault();
    setBusy('account');
    try { const { user: u } = await api.put('/api/auth/account', account); onUserChange(u); toast('Compte mis à jour'); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(''); }
  };

  const savePassword = async e => {
    e.preventDefault();
    if (pw.next !== pw.confirm) return toast('Les deux mots de passe ne correspondent pas', 'error');
    setBusy('password');
    try {
      await api.put('/api/auth/password', { current: pw.current, next: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      toast('Mot de passe changé — les autres sessions sont déconnectées');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(''); }
  };

  const logoutEverywhere = async () => {
    if (!(await confirm({ title: 'Déconnecter tous les appareils ?', message: 'Vous devrez vous reconnecter partout, y compris ici.', confirmLabel: 'Déconnecter' }))) return;
    await api.post('/api/auth/logout-everywhere').catch(() => {});
    onLoggedOut();
  };

  const exportJson = async () => {
    setBusy('export');
    try {
      const res = await request('GET', '/api/admin/export', undefined, { raw: true });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `portfolio-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(''); }
  };

  const importJson = async file => {
    if (!file) return;
    let content;
    try { content = JSON.parse(await file.text()); }
    catch { return toast('Ce fichier n\'est pas un JSON valide', 'error'); }
    const ok = await confirm({
      title: 'Remplacer tout le contenu ?',
      message: `Le contenu actuel (profil, projets, expériences…) sera remplacé par celui de « ${file.name} ». Pensez à exporter une sauvegarde avant.`,
      danger: true, confirmLabel: 'Importer',
    });
    if (!ok) return;
    setBusy('import');
    try { await api.post('/api/admin/import', content); toast('Contenu importé'); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(''); }
  };

  return (
    <>
      <PageHeader title="Mon compte" subtitle={user.lastLoginAt ? `Dernière connexion le ${formatDate(user.lastLoginAt, { dateStyle: 'long', timeStyle: 'short' })}` : undefined} />
      <div className="editor__main editor__main--narrow">
        <Card title="Identifiants" description="L'adresse e-mail sert à vous connecter.">
          <form className="fgrid" onSubmit={saveAccount}>
            <div className="field field--half">
              <label className="field__label" htmlFor="acc-name">Nom affiché</label>
              <input id="acc-name" className="input" value={account.name} onChange={e => setAccount(a => ({ ...a, name: e.target.value }))} />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="acc-email">E-mail de connexion</label>
              <input id="acc-email" className="input" type="email" required value={account.email} onChange={e => setAccount(a => ({ ...a, email: e.target.value }))} autoComplete="username" />
            </div>
            <div className="field"><Button type="submit" variant="ghost" loading={busy === 'account'}>Enregistrer</Button></div>
          </form>
        </Card>

        <Card title="Mot de passe" description="10 caractères minimum. Les autres sessions seront déconnectées.">
          <form className="fgrid" onSubmit={savePassword}>
            <div className="field">
              <label className="field__label" htmlFor="pw-current">Mot de passe actuel</label>
              <input id="pw-current" className="input" type="password" required autoComplete="current-password" value={pw.current} onChange={e => setPw(p => ({ ...p, current: e.target.value }))} />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="pw-next">Nouveau mot de passe</label>
              <input id="pw-next" className="input" type="password" required minLength={10} autoComplete="new-password" value={pw.next} onChange={e => setPw(p => ({ ...p, next: e.target.value }))} />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="pw-confirm">Confirmation</label>
              <input id="pw-confirm" className="input" type="password" required minLength={10} autoComplete="new-password" value={pw.confirm} onChange={e => setPw(p => ({ ...p, confirm: e.target.value }))} />
            </div>
            <div className="field"><Button type="submit" loading={busy === 'password'} icon="lock">Changer le mot de passe</Button></div>
          </form>
        </Card>

        <Card title="Sauvegarde" description="Exportez tout le contenu du site dans un fichier JSON, ou restaurez une sauvegarde.">
          <div className="button-row">
            <Button variant="ghost" icon="download" loading={busy === 'export'} onClick={exportJson}>Exporter (JSON)</Button>
            <Button variant="ghost" icon="upload" loading={busy === 'import'} onClick={() => fileRef.current.click()}>Importer…</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={e => { importJson(e.target.files[0]); e.target.value = ''; }} />
          </div>
        </Card>

        <Card title="Sécurité">
          <div className="button-row">
            <Button variant="danger-ghost" icon="logout" onClick={logoutEverywhere}>Déconnecter tous les appareils</Button>
          </div>
          <p className="muted"><AIcon name="lock" size={13} /> Les sessions expirent automatiquement après 8 heures.</p>
        </Card>
      </div>
    </>
  );
}
