import React, { useEffect, useRef, useState } from 'react';
import { advise, questions } from './choix';
import { operators } from './data';

const MISSING = {
  data: (r) => `Data limitée à ${r.offer.data}, un peu juste pour votre usage`,
  debit: (r) => `${r.offer.download} Mb/s, un peu lent pour votre usage`,
  appels: () => 'Appels non illimités',
  etranger: () => 'Pas d’heures vers l’international indiquées',
};

const reasons = (r, answers, money) => {
  const { offer, tab, cost, missing } = r;
  const list = [];
  // Une box 4G/5G proposée à quelqu'un qui a la fibre : le dire d'emblée
  if (answers.lieu === 'fibre' && tab === 'box4g') list.push({ ok: false, text: 'Ce n’est pas de la fibre : box sur le réseau mobile' });
  if (tab === 'fibre') list.push({ ok: true, text: `${money(cost)}/mois en tout, ligne ONATi comprise` });
  if (answers.budget !== 'libre') {
    list.push(missing.includes('budget')
      ? { ok: false, text: `${money(r.over)} au-dessus de votre budget` }
      : { ok: true, text: 'Dans votre budget' });
  }
  missing.filter((m) => m !== 'budget').forEach((m) => list.push({ ok: false, text: MISSING[m](r) }));
  if (!missing.includes('data') && !missing.includes('debit')) list.push({ ok: true, text: 'Suffisant pour votre usage' });
  if (tab === 'mobile' && answers.appels !== 'peu' && !missing.includes('appels') && !missing.includes('etranger')) {
    list.push({ ok: true, text: answers.appels === 'monde' ? 'Appels illimités ici, et des heures vers l’international' : 'Appels illimités' });
  }
  if (tab !== 'mobile' && answers.engagement === 'sans') {
    list.push(r.unsure
      ? { ok: false, text: `Engagement non précisé : demandez à ${operators[offer.operator].name}` }
      : { ok: true, text: 'Possible sans engagement' });
  }
  if (answers.engagement === 'ok' && offer.reva && offer.reva.price < offer.price) list.push({ ok: true, text: `${money(offer.reva.price)}/mois si vous avez un forfait Vini Reva (engagement 24 mois)` });
  if (answers.lieu === 'doute' && tab === 'fibre') list.push({ ok: false, text: 'Seulement si la fibre arrive chez vous' });
  return list;
};

const Conseil = ({ money, currency, renderOffer, onClose }) => {
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(0);
  const title = useRef(null);
  const steps = questions(answers);
  const done = step >= steps.length;

  // Chaque écran remplace le précédent : le titre reprend le focus pour les lecteurs d'écran
  useEffect(() => {
    title.current.focus({ preventScroll: true });
    title.current.scrollIntoView({ block: 'nearest' });
  }, [step]);

  const pick = (question, id) => {
    // Changer « C'est pour quoi ? » change les questions suivantes
    setAnswers(question.id === 'lieu' && id !== answers.lieu ? { lieu: id } : { ...answers, [question.id]: id });
    setStep(step + 1);
  };

  if (done) {
    const { top, fibreFrom } = advise(answers);
    const good = top.filter((r) => !r.missing.length).length;
    return (
      <div className="conseil">
        <div className="conseil-bar">
          <button className="conseil-back" onClick={() => setStep(step - 1)}>Retour</button>
          {currency}
        </div>
        <h2 ref={title} tabIndex={-1}>
          {good === 0 ? 'Rien ne coche tout, voici le plus proche' : top.length > 1 ? `Vos ${top.length} offres` : 'Votre offre'}
        </h2>
        <p className="conseil-note">
          {good > 0 && good < top.length && `${good === 1 ? 'Une seule offre coche' : `${good} offres cochent`} tout. Le reste s’en approche. `}
          {good > 0 && `Les moins chères qui suffisent à votre usage passent d’abord${answers.lieu === 'fibre' ? ', en commençant par la fibre' : ''}.`}
          {answers.lieu === 'fibre' && top.some((r) => r.tab === 'box4g') && ' Les box 4G/5G complètent la liste.'}
          {good > 0 && top.some((r) => r.unsure) && ' Celles dont l’engagement n’est pas précisé viennent ensuite.'}
        </p>
        {fibreFrom && (
          <p className="conseil-note">Pour cet usage, la fibre commence à {money(fibreFrom)}/mois, ligne ONATi comprise : c’est au-dessus de votre budget.</p>
        )}
        <div className="grid">
          {top.map((r) => renderOffer(r, (
            <ul className="why">
              {reasons(r, answers, money).map((w) => <li key={w.text} className={w.ok ? 'yes' : 'no'}>{w.text}</li>)}
            </ul>
          )))}
        </div>
        <div className="conseil-end">
          <button className="locate" onClick={() => onClose(top[0].tab)}>Voir toutes les offres</button>
          <button className="locate locate-second" onClick={() => { setAnswers({}); setStep(0); }}>Recommencer</button>
        </div>
      </div>
    );
  }

  const question = steps[step];
  return (
    <div className="conseil conseil-ask">
      <div className="conseil-bar">
        <button className="conseil-back" onClick={() => (step ? setStep(step - 1) : onClose())}>{step ? 'Retour' : 'Fermer'}</button>
        <span>Question {step + 1} sur {steps.length}</span>
      </div>
      <div className="conseil-progress" aria-hidden="true"><span style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
      <h2 ref={title} tabIndex={-1}>{question.title}</h2>
      {question.note && answers.lieu !== 'sans' && <p className="conseil-note">{question.note}</p>}
      <div className="conseil-options">
        {question.options.map((o) => (
          <button key={o.id} aria-pressed={answers[question.id] === o.id} onClick={() => pick(question, o.id)}>
            <strong>{o.label || `Jusqu’à ${money(o.max)}`}</strong>
            {o.hint && <span>{o.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
};

export default Conseil;
