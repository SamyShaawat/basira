// The AI providers tab of the Settings window. Keys live in main: here there is only what is typed.
import { useState } from 'react'
import { modelName, type Models, type ProviderId } from '../core/providers'
import type { Settings } from '../core/settings'
import type { KeyList } from '../shared/ipc'
import { LocalModels } from './LocalModels'
import { modelOptions, providerOptions, useLocalChoices } from './modelChoices'
import { ModelGroup, PrivacyGroup, sentTo } from './ProviderFields'
import { KeyFields, useProviderKey } from './ProviderKey'
import { cloudModels, type KeyDraft, ownModels } from './providerModels'

export { cloudModels, needsKey, ownModels, unansweredBy, unansweredByOwn } from './providerModels'

type Props = {
  choice: Pick<Settings, 'provider' | 'models' | 'custom' | 'local' | 'patient' | 'endpoint'>
  onChoice: (choice: Partial<Pick<Settings, 'provider' | 'models' | 'local' | 'patient' | 'endpoint'>>) => void
  draft: KeyDraft
  onDraft: (draft: KeyDraft) => void
  /** What main has, once it has answered. */
  list: KeyList | undefined
  current: Models | undefined
  /** Why Save did not close the window. */
  error: string | undefined
}

type PageProps = Pick<Props, 'choice' | 'onChoice'>

export function Providers({ choice, onChoice, draft, onDraft, list, current, error }: Props) {
  // With Ollama or Custom nothing of a cloud provider is shown: any of them serves for what is worked out.
  const id: ProviderId =
    choice.provider === 'ollama' || choice.provider === 'custom' ? 'openai' : choice.provider
  const localChoices = useLocalChoices(choice.local)
  const cloud = cloudModels(id, choice.models, choice.custom, current)
  const own = ownModels(choice)
  const apiKey = useProviderKey({
    provider: choice.provider,
    id,
    name: cloud.provider.name,
    ownValue: own.value,
    draft,
    onDraft,
    list,
  })
  const keyKept = list?.memory
    ? 'This computer has no protected key store, so a key is kept only until Basira closes.'
    : 'API keys are encrypted by your operating system.'
  const page = { choice, onChoice }

  return (
    <>
      <div className="field">
        <label htmlFor="setting-provider">Provider:</label>
        <select
          id="setting-provider"
          value={choice.provider}
          onChange={(event) => {
            apiKey.forget()
            apiKey.hide()
            onChoice({ provider: event.target.value as Settings['provider'] })
          }}
        >
          {providerOptions}
        </select>
      </div>
      {choice.provider !== 'ollama' && <KeyFields apiKey={apiKey} error={error} />}
      {choice.provider === 'custom' ? (
        <CustomPage
          {...page}
          own={own}
          keyKept={keyKept}
          onModel={(endpoint) => {
            // A test of another server's key says nothing here.
            apiKey.forget()
            apiKey.hide()
            onChoice({ endpoint })
          }}
        />
      ) : choice.provider === 'ollama' ? (
        <OllamaPage {...page} localChoices={localChoices} />
      ) : (
        <CloudPage {...page} id={id} cloud={cloud} keyKept={keyKept} />
      )}
    </>
  )
}

type CustomProps = PageProps & {
  own: ReturnType<typeof ownModels>
  keyKept: string
  onModel: (endpoint: string) => void
}

function CustomPage({ choice, onChoice, own, keyKept, onModel }: CustomProps) {
  return (
    <>
      <ModelGroup
        value={own.value}
        options={modelOptions(own.groups)}
        modelId={own.modelId}
        onChange={onModel}
      >
        <p className="muted">
          A server at any https address, or over http one on this PC or in your own network. Add
          its models under Custom models, which &quot;Show advanced settings&quot; shows.
        </p>
      </ModelGroup>
      <PrivacyGroup patient={choice.patient} onPatient={(patient) => onChoice({ patient })}>
        {sentTo(
          own.away
            ? `${own.away} on the internet. They leave this PC.`
            : 'the endpoint saved with your custom model.',
          keyKept,
        )}
      </PrivacyGroup>
    </>
  )
}

type OllamaProps = PageProps & { localChoices: ReturnType<typeof useLocalChoices> }

function OllamaPage({ choice, onChoice, localChoices }: OllamaProps) {
  const [choosing, setChoosing] = useState(false)
  return (
    <>
      <fieldset>
        <legend>Ollama</legend>
        <p className="muted">
          Runs on this PC with Ollama. Images stay on this computer. No API key is needed.
        </p>
        <button type="button" className="button local-open" onClick={() => setChoosing(true)}>
          Local models...
        </button>
      </fieldset>
      <ModelGroup
        value={choice.local}
        options={localChoices.options}
        modelId={choice.local}
        onFocus={localChoices.read}
        onChange={(local) => onChoice({ local })}
      />
      <PrivacyGroup patient={choice.patient} onPatient={(patient) => onChoice({ patient })}>
        Off by default. Nothing of a study leaves this computer.
      </PrivacyGroup>
      {choosing && (
        // Its keys stay here: Escape must not close the Settings window too.
        <div onKeyDown={(event) => event.stopPropagation()}>
          <LocalModels
            onUse={(name) => {
              onChoice({ local: name })
              setChoosing(false)
            }}
            onClose={() => setChoosing(false)}
          />
        </div>
      )}
    </>
  )
}

type CloudProps = PageProps & {
  id: ProviderId
  cloud: ReturnType<typeof cloudModels>
  keyKept: string
}

function CloudPage({ choice, onChoice, id, cloud, keyKept }: CloudProps) {
  const { provider, value, modelId, added, other, follows, gone, recommended, exact } = cloud
  return (
    <>
      <ModelGroup
        value={value}
        options={modelOptions(cloud.groups)}
        modelId={modelId}
        onChange={(model) => onChoice({ models: { ...choice.models, [id]: model } })}
      >
        {follows && (
          <p className="muted">Basira uses the newest version of the model you choose.</p>
        )}
        {(added || (other && !provider.saysImages)) && (
          <p className="muted">Not checked by Basira: this model may not accept images.</p>
        )}
        {gone && (
          <p className="muted">
            {provider.name} does not list the model you chose now. Basira uses{' '}
            {modelName(recommended, exact(recommended))}.
          </p>
        )}
      </ModelGroup>
      <PrivacyGroup patient={choice.patient} onPatient={(patient) => onChoice({ patient })}>
        {sentTo(`${provider.name} under your own API key.`, keyKept)}
      </PrivacyGroup>
    </>
  )
}
