import '@fontsource/instrument-serif/latin-400-italic.css'
import './inter.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'

export const metadata={title:'KAVACH-ZK • Private transaction verification',description:'Explore and measure zero-knowledge transaction reporting with synthetic bank credentials.'}
// A missing Next chunk can leave only server HTML after the loader times out.
// Run outside React. Never retry a hydrated page, slow API or sandbox form.
const startupGuard=`if(location.pathname==='/'){
 window.addEventListener('load',()=>setTimeout(()=>{
  if(document.documentElement.dataset.cinema||!document.querySelector('canvas.current'))return
  try{
   const key='kavach:startup-retry'
   if(sessionStorage.getItem(key))return
   sessionStorage.setItem(key,'1')
   location.reload()
  }catch{}
 },4000),{once:true})
}`
export default function Layout({children}) {
  return <html lang="en"><head><script dangerouslySetInnerHTML={{__html:startupGuard}}/></head><body>{children}</body></html>
}
