import type { ReactNode } from 'react'
import { LabelButton, LabelLink } from '../components/Label'
import { startCatalog } from '../data/catalog'

/** Empty and broken pages share one drawing: a pattern piece nobody has cut yet. */
export const Blank = ({ title, children, act, as: H = 'h1' }: { title: string; children: ReactNode; act?: ReactNode; as?: 'h1' | 'h2' }) => (
  <div className="blank"><svg viewBox="150 150 500 760" aria-hidden><path pathLength={1} d="M456 174C500 190 552 210 594 232C582 292 574 352 582 418C572 520 568 600 580 690C590 760 598 830 602 888C560 906 500 908 462 892C416 872 392 806 388 706L385 560C408 460 440 320 456 174Z" /><path className="grain" d="M490 380V760" /></svg><div><H>{title}</H><p>{children}</p>{act}</div></div>
)
/** The shop before its first piece is published. */
export const Opening = ({ as }: { as?: 'h1' | 'h2' }) => <Blank as={as} title="The first picks are being pressed" act={<LabelLink to="/how" tone="cloth">See how we pick</LabelLink>}>They’ll be laid out here soon, each with its own four-number code.</Blank>
export const Trouble = () => <Blank title="The shop didn’t open" act={<LabelButton tone="cloth" onClick={() => void startCatalog()}>Try again</LabelButton>}>We couldn’t load the pieces. Check your connection, then try again.</Blank>
export const Missing = ({ code }: { code?: string }) => <div className="page paper"><Blank title={code ? `Nothing has the code ${code}` : 'This page was never cut'} act={<LabelLink to={code ? '/find' : '/picks'} tone="cloth">{code ? 'Try another code' : 'See all picks'}</LabelLink>}>{code ? 'It may have sold out and come down. Check the number in the video once more.' : 'The address is wrong, or the page has moved.'}</Blank></div>
