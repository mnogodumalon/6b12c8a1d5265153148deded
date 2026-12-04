/**
 * Familie anmelden — 4-Schritt-Wizard.
 * Steps: 1) Erziehungsberechtigte erfassen → 2) Notfallkontakt erfassen → 3) Kinder erfassen (inkl. Wunsch-Zeltgruppe je Kind) → 4) Prüfen & verbindlich anmelden.
 * Reads: zeltgruppen. Writes: anmeldungen (eine Anmeldung), kinder (ein Datensatz je Kind, via flow.lists.kinder).
 * Composes: IntentWizardShell, Bound, Field, ListEntries, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText } from '@/lib/journey';
import { useFamilieAnmeldenFlow } from '@/lib/journey/flows/FamilieAnmelden';
import { tx } from '@/i18n';

export default function FamilieAnmeldenPage() {
  const [step, setStep] = useState(1);
  const flow = useFamilieAnmeldenFlow({
    steps: {
      eltern_vorname: 1, eltern_nachname: 1, strasse: 1, hausnummer: 1, postleitzahl: 1, ort: 1, telefon: 1, email: 1,
      notfall_vorname: 2, notfall_nachname: 2, notfall_telefon: 2, notfall_beziehung: 2,
      kind_vorname: 3, kind_nachname: 3, geburtsdatum: 3, tshirt_groesse: 3, schwimmer: 3, allergien_medikamente: 3, wunschgruppe: 3,
      bestaetigung: 4,
    },
    items: {
      wunschgruppe: r => ({ id: r.id, title: fieldText(r, 'gruppenname'), subtitle: fieldText(r, 'beschreibung') }),
    },
  });
  const anm = flow.forms.anmeldungen;
  const kind = flow.forms.kinder;

  return (
    <IntentWizardShell
      title={tx('Familie anmelden')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Erfasse Eltern, Notfallkontakt und Kinder und melde die Familie verbindlich an.'),
        needs: [tx('Anschrift und Kontaktdaten'), tx('Notfallkontakt'), tx('Geburtsdaten der Kinder')],
      }}
    >
      <WizardStep label={tx('Erziehungsberechtigte')} description={tx('Wer meldet an? Name, Anschrift und Kontaktdaten angeben.')}>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={anm} name="eltern_vorname" />
            <Bound form={anm} name="eltern_nachname" />
          </div>
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Bound form={anm} name="strasse" />
            <Bound form={anm} name="hausnummer" />
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
            <Bound form={anm} name="postleitzahl" />
            <Bound form={anm} name="ort" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={anm} name="telefon" />
            <Bound form={anm} name="email" />
          </div>
          <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Notfallkontakt')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Notfallkontakt')} description={tx('Wer ist erreichbar, wenn wir dich nicht erreichen?')}>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={anm} name="notfall_vorname" />
            <Bound form={anm} name="notfall_nachname" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={anm} name="notfall_telefon" />
            <Bound form={anm} name="notfall_beziehung" />
          </div>
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Kinder')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Kinder')} description={tx('Erfasse jedes Kind einzeln und wähle seine Wunsch-Zeltgruppe.')}>
        <div className="space-y-4">
          <ListEntries list={flow.lists.kinder}>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Bound form={kind} name="kind_vorname" />
                <Bound form={kind} name="kind_nachname" />
              </div>
              <Bound form={kind} name="geburtsdatum" />
              <Bound form={kind} name="tshirt_groesse" />
              <Bound form={kind} name="schwimmer" />
              <Bound form={kind} name="allergien_medikamente" rows={3} />
              <Field form={kind} name="wunschgruppe">
                <EntitySelectStep
                  {...flow.picks.wunschgruppe.select}
                  {...flow.pick('wunschgruppe')}
                  avatar="none"
                  columns={2}
                  searchPlaceholder={tx('Zeltgruppe suchen …')}
                />
              </Field>
            </div>
          </ListEntries>
          <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Verbindlich anmelden')}
            whatHappensNext={tx('Die Anmeldung und alle Kinder werden gespeichert. Danach kannst du eine weitere Familie anmelden.')}
          >
            <Bound form={anm} name="bestaetigung" />
          </SummaryStep>
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          restartLabel={tx('Weitere Familie anmelden')}
          next={[{ label: tx('Zum Dashboard'), href: '#/' }]}
          whatHappensNext={tx('Die Wunsch-Zeltgruppen sind vorgemerkt. Wir melden uns bei Rückfragen.')}
        />
      )}
    </IntentWizardShell>
  );
}
