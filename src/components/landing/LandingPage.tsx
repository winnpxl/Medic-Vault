import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import {
  ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, CaretRight, Check, FileText, Files,
  ImageSquare, List, MagnifyingGlass, Plus, ShieldCheck,
  Stethoscope, UserCircle, UsersThree, X,
} from '@phosphor-icons/react';
import { ActivitySlip, ReferralEnvelope, StaffPass } from './FeatureArt';
import { RecordFolder } from './RecordFolder';
import './landing.css';

const navigation = [
  ['Features', '#features'], ['How it works', '#how-it-works'], ['Public folders', '#public-folders'], ['FAQs', '#faq'],
];
const features = [
  { icon: Files, title: 'One record, many files', text: 'Group documents by patient and see when each file was added.' },
  { icon: UsersThree, title: 'Separate workspaces', text: 'Switch between your own record and the patients you care for at work.' },
  { icon: ShieldCheck, title: 'Access you control', text: 'Choose who on your team can view or edit patient records.' },
];
const steps = [
  ['Find a patient', 'Search by name or record ID. Try looking up Ada in the sample registry.'],
  ['Open their documents', 'Check the category, size and upload date of each file in the patient’s record.'],
  ['Manage team access', 'Try changing who can view or edit records across the clinic.'],
];
const questions = [
  ['Can I use Medic Vault on my own?', 'Yes. Choose Individual when you sign up and verify your email. You can create a personal record without joining a clinic.'],
  ['Can my clinic see my personal record?', 'Your personal workspace stays separate when you join a clinic. The clinic can only manage records in its own workspace.'],
  ['How do I set up a clinic?', 'Choose the organization option when you register, or set up an organization from your workspace. Submit your clinic details for review. Once approved, you can create invitation links and share them with staff.'],
  ['Which files can I add?', 'Where uploads are enabled, you can attach PDFs, JPEGs and PNGs up to 4 MiB each. Each record can hold up to 100 documents and 100 MiB in total.'],
  ['What happens when I archive a record?', 'Archiving removes the record from the active list and keeps its documents available to people with access. Restore the record to edit it or add more files.'],
];
const patients = [
  { name: 'Ada Okafor', id: 'MV-1042', files: ['Blood test', 'Chest X-ray', 'Prescription'] },
  { name: 'Tomi Bello', id: 'MV-1043', files: ['Lab report', 'Knee scan'] },
  { name: 'Noah James', id: 'MV-1044', files: ['Allergy panel'] },
];
const fileDetails = ['Lab result · 240 KiB', 'Imaging · 1.2 MiB', 'Prescription · 84 KiB'];

function Brand() {
  return <a href="#top" className="mv-brand"><img src="/logo.png" width="36" height="36" alt="" />Medic Vault</a>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return <header className="mv-header" onKeyDown={event => {
    if (open && event.key === 'Escape') { setOpen(false); menu.current?.focus(); }
  }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="mv-wrap mv-bar">
      <Brand />
      <div className="mv-actions">
        <Link to="/login">Sign in</Link>
        <Link className="mv-button" to="/signup">Get started <ArrowUpRight /></Link>
        <button className="mv-menu" aria-label={open ? 'Close menu' : 'Open menu'} ref={menu}
          aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
          {open ? <X /> : <List />}
        </button>
      </div>
      <nav id="main-nav" aria-label="Main" data-open={open}>
        {navigation.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        <Link to="/signup" className="mv-menu-signup">Get started <ArrowUpRight /></Link>
      </nav>
    </div>
  </header>;
}

function Tour() {
  const [step, setStep] = useState(0);
  const [patient, setPatient] = useState(patients[0]);
  const [query, setQuery] = useState('');
  const [grants, setGrants] = useState(['Edit', 'View', 'None']);
  const preview = useRef<HTMLDivElement>(null);
  function selectStep(event: MouseEvent<HTMLButtonElement>, index: number) {
    setStep(index);
    if (event.detail && window.matchMedia('(max-width: 800px)').matches) {
      preview.current?.scrollIntoView({ block: 'nearest' });
    }
  }
  const matches = patients.filter(p => (p.name + ' ' + p.id).toLowerCase().includes(query.trim().toLowerCase()));
  return <section id="how-it-works" className="mv-wrap mv-tour">
    <div>
      <h2>Inside the vault</h2>
      <div className="mv-steps">
        {steps.map(([title, text], i) => <div key={title}>
          <button onClick={event => selectStep(event, i)} aria-pressed={step === i} aria-controls="sample-view">
            <span>0{i + 1}</span>{title}<ArrowRight />
          </button>
          <p>{text}</p>
        </div>)}
      </div>
    </div>
    <div className="mv-demo" id="sample-view" ref={preview}>
      <div className="mv-window">
        <div className="mv-window-bar"><Stethoscope size={20}/>Cedar Clinic <span>Interactive sample</span></div>
        <div className="mv-window-body">
          <h3 aria-live="polite">{['Patient registry', patient.name, 'Record access'][step]}</h3>
          {step === 0 && <>
            <label className="mv-search">
              <MagnifyingGlass size={18}/>
              <input type="search" aria-label="Search sample patients" placeholder="Find a patient or ID" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
            {matches.map(p => <button key={p.id} className="mv-row" onClick={() => { setPatient(p); setStep(1); }}>
              <UserCircle size={24} /><span>{p.name}</span><small>{p.id}</small><CaretRight />
            </button>)}
            {!matches.length && <p>No match. <button onClick={() => setQuery('')}>Clear search</button></p>}
          </>}
          {step === 1 && <>
            <p>{patient.id} · Medical documents</p>
            {patient.files.map((file, i) => <div key={file} className="mv-row">
              {i === 1 ? <ImageSquare size={22} /> : <FileText size={22} />}
              <span>{file}<small>{fileDetails[i]}</small></span><small>{14 - i} May</small>
            </div>)}
            <button className="mv-back" onClick={() => setStep(0)}>Back to registry</button>
          </>}
          {step === 2 && <>
            <p>Applies to all records in Cedar Clinic.</p>
            {['Amara Nwosu', 'Maya Cole', 'Sam Adeyemi'].map((name, i) => <label key={name} className="mv-row">
              <UserCircle size={24}/><span>{name}</span>
              <select value={grants[i]} aria-label={`Record access for ${name}`} onChange={e => setGrants(grants.map((g, j) => i === j ? e.target.value : g))}>
                <option>None</option><option>View</option><option>Edit</option>
              </select>
            </label>)}
            <p className="mv-local"><Check /> Sample changes stay on this page.</p>
          </>}
        </div>
      </div>
    </div>
  </section>;
}

const sampleFolders = [
  { label: 'Referral', files: ['Referral letter', 'Chest X-ray'] },
  { label: 'Follow-up', files: ['Visit summary', 'Lab report'] },
];

function PublicFolders() {
  const [example, setExample] = useState(0);
  return <section id="public-folders" className="mv-sharing" aria-labelledby="sharing-title">
    <div className="mv-wrap mv-sharing-layout">
      <div className="mv-sharing-copy">
        <span className="mv-planned">Planned feature</span>
        <h2 id="sharing-title">Public folders</h2>
        <p>A specialist might only need a referral letter and an X-ray. We’re planning a way to share selected files through an expiring link while keeping the rest of the record private.</p>
        <div className="mv-examples" role="group" aria-label="Sample public folders">
          {sampleFolders.map(({ label }, i) => <button key={label}
            onClick={() => setExample(i)} aria-pressed={i === example} aria-controls="folder-example">
            {label}
          </button>)}
        </div>
        <p className="mv-example-files" id="folder-example" aria-live="polite" aria-atomic="true">
          <Files size={20} aria-hidden="true" />
          <span>Sample files · {sampleFolders[example].files.join(' and ')}</span>
        </p>
      </div>
      <ReferralEnvelope followUp={example === 1} />
    </div>
  </section>;
}

function ClinicFeatures() {
  return <div className="mv-wrap mv-clinic">
    <section aria-labelledby="invites-title">
      <div className="mv-desk mv-staff"><StaffPass /></div>
      <h2 id="invites-title">Team invitations</h2>
      <p>Invite a colleague with a seven-day link tied to their email. Once they join, the clinic owner decides whether they can view or edit patient records.</p>
    </section>
    <section aria-labelledby="history-title">
      <div className="mv-desk mv-history"><ActivitySlip /></div>
      <h2 id="history-title">Workspace activity</h2>
      <p>Check who uploaded a document or changed access and when. Clinic owners and admins can search recent activity by team member or filter by action.</p>
    </section>
  </div>;
}

export function LandingPage() {
  useEffect(() => {
    // The route can load after the browser first looks for the anchor.
    const anchor = window.location.hash.slice(1);
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
  }, []);

  return <div id="top" className="mv">
    <Header />
    <main>
      <section className="mv-wrap mv-hero">
        <div className="mv-intro">
          <h1>Your medical<br/>records, sorted.</h1>
          <p>Find lab results, scans and prescriptions in one place. Use Medic Vault for your own health records or with your team at the clinic.</p>
          <div className="mv-choices">
            <Link className="mv-button" to="/signup">Create an account <ArrowRight /></Link>
            <a href="#how-it-works">Explore the vault <ArrowDown /></a>
          </div>
        </div>
        <RecordFolder />
      </section>

      <section className="mv-wrap mv-features" id="features" aria-label="Features">
        {features.map(({ icon: Icon, title, text }) => <article key={title}>
          <Icon weight="duotone" size={34} /><h3>{title}</h3><p>{text}</p>
        </article>)}
      </section>
      <Tour />
      <PublicFolders />
      <ClinicFeatures />
      <section id="faq" className="mv-wrap mv-faq">
        <h2>Common questions</h2>
        <div>{questions.map(([question, answer]) => <details key={question}>
          <summary>{question}<Plus /></summary><p>{answer}</p>
        </details>)}</div>
      </section>
      <section className="mv-end">
        <div className="mv-wrap">
          <h2>Start with your record.</h2>
          <Link className="mv-button" to="/signup">Get started <ArrowRight /></Link>
        </div>
      </section>
    </main>
    <footer className="mv-wrap mv-footer">
      <Brand /><span>© {new Date().getFullYear()} Medic Vault</span>
      <a href="/landing/credits.txt">Credits</a><a href="#top">Back to top <ArrowUp /></a>
    </footer>
  </div>;
}
