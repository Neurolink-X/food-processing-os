export const MAX_ARTWORK_BYTES=2*1024*1024;
export function isDraftArtwork(mime:string,size:number,header:Uint8Array):boolean{
 if(!Number.isSafeInteger(size)||size<8||size>MAX_ARTWORK_BYTES)return false;
 if(mime==="image/png")return [137,80,78,71,13,10,26,10].every((byte,i)=>header[i]===byte);
 if(mime==="image/jpeg")return header[0]===255&&header[1]===216&&header[2]===255;
 return false;
}
