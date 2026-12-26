import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Go } from '../lib/router'

/** The main button: a woven garment label, tacked down at both ends. It lifts off its stitches when touched. */
const Weave = ({ children }: { children: ReactNode }) => (
  <><i className="label-under" aria-hidden /><span className="label-face"><svg className="label-tack" viewBox="0 0 10 40" aria-hidden><path d="M2 6L8 13M8 6L2 13M2 27L8 34M8 27L2 34" /></svg><b>{children}</b><svg className="label-tack" viewBox="0 0 10 40" aria-hidden><path d="M2 6L8 13M8 6L2 13M2 27L8 34M8 27L2 34" /></svg></span></>
)
type Tone = 'chalk' | 'silk' | 'cloth'
const cls = (tone: Tone = 'chalk', extra = '') => `label label-${tone} ${extra}`
export const LabelLink = ({ to, tone, className, children }: { to: string; tone?: Tone; className?: string; children: ReactNode }) => <Go to={to} className={cls(tone, className)}><Weave>{children}</Weave></Go>
export const LabelOut = ({ tone, className, children, ...a }: { tone?: Tone } & AnchorHTMLAttributes<HTMLAnchorElement>) => <a target="_blank" rel="noopener sponsored nofollow" className={cls(tone, className)} {...a}><Weave>{children}</Weave></a>
export const LabelButton = ({ tone, className, children, ...b }: { tone?: Tone } & ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className={cls(tone, className)} {...b}><Weave>{children}</Weave></button>

/** Quiet links are marked in chalk. */
export const Chalk = () => <svg className="chalk" viewBox="0 0 200 9" preserveAspectRatio="none" aria-hidden><path pathLength={1} d="M2 6C36 2 70 7 104 4S168 3 198 5" /></svg>
