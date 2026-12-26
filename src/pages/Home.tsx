import { Bolts } from '../components/Bolts'
import { Bunch } from '../components/Bunch'
import { Footer } from '../components/Footer'
import { Plan } from '../components/Plan'
import { Story } from '../components/Story'
import { useCatalog } from '../data/catalog'
import { Opening, Trouble } from './Trouble'

export function Home() {
  const { products, status } = useCatalog()
  return <div className="home"><Story />{status === 'error' ? <Trouble /> : status === 'ready' && !products.length ? <section className="opening paper joined" id="latest"><Opening as="h2" /></section> : <><Bunch pieces={products.slice(0, 8)} /><Bolts pieces={products} /><Plan pieces={products} /></>}<Footer /></div>
}
