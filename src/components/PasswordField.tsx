import { useId, useState } from 'react'

export function PasswordField({ label = 'Password', name = 'password', autoComplete = 'new-password', minLength = 8 }: { label?: string; name?: string; autoComplete?: string; minLength?: number }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return <div className="password-field"><label htmlFor={id}>{label}</label><div className="password-input"><input id={id} name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} maxLength={128} required /><button type="button" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? 'Hide' : 'Show'}</button></div></div>
}
