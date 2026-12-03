export const brandMarkPaths={letter:"M12 12h25v7L21 32h15v5H11v-7l16-13H12z",leaf:"M30 11c3-5 8-6 12-5-1 5-4 8-10 9"} as const;
export function BrandMark({size=48}:{size?:number}={}){
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none" focusable="false">
  <rect width="48" height="48" rx="13" fill="#103d30"/>
  <path d={brandMarkPaths.letter} fill="#dcf9a4"/>
  <path d={brandMarkPaths.leaf} fill="#8dd56a"/>
 </svg>;
}
