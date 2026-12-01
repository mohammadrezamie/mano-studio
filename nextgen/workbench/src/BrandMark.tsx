// One locally bundled owner-selected Graphite Architecture mark. Decorative; adjacent text names the app.
const source=new URL("./brand.svg",import.meta.url).href;
export function BrandMark({size=37}:{size?:number}){
 return <img src={source} width={size} height={size} alt="" aria-hidden="true" data-testid="brand-mark"/>;
}
