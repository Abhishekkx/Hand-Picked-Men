import { WOMEN } from '../data/shop'
import { Go } from '../lib/router'
import { Finder } from './Finder'
import { Chalk } from './Label'

/** The end of every page is the inside of the jacket: silk, and the label sewn into it. */
export const Footer = ({ finder = true }: { finder?: boolean }) => (
  <footer className="foot">
    <i className="foot-edge" aria-hidden />
    {finder && <div className="foot-find"><h2>Saw it in a video?</h2><Finder big /></div>}
    <div className="foot-label"><p>Hand Picked</p><p>for a man like you</p></div>
    <nav aria-label="Footer"><Go to="/picks">All picks<Chalk /></Go><Go to="/find">Find a code<Chalk /></Go><Go to="/saved">Saved<Chalk /></Go><Go to="/how">How we pick<Chalk /></Go><a href={WOMEN}>The women’s site<Chalk /></a></nav>
    <p className="foot-fine">Some links here are affiliate links. If you buy through one, the store pays us a small commission and your price stays the same.</p>
  </footer>
)
