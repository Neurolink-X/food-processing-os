import {expect,test} from "@playwright/test";
import {isDraftArtwork,MAX_ARTWORK_BYTES} from "../../apps/web/src/lib/draft-artwork";
test("draft artwork requires a bounded supported raster signature",()=>{
 const png=new Uint8Array([137,80,78,71,13,10,26,10]);
 const jpeg=new Uint8Array([255,216,255,224,0,0,0,0]);
 expect(isDraftArtwork("image/png",100,png)).toBe(true);
 expect(isDraftArtwork("image/jpeg",100,jpeg)).toBe(true);
 expect(isDraftArtwork("image/png",MAX_ARTWORK_BYTES+1,png)).toBe(false);
 expect(isDraftArtwork("image/svg+xml",100,png)).toBe(false);
 expect(isDraftArtwork("image/png",100,jpeg)).toBe(false);
 expect(isDraftArtwork("image/jpeg",4,jpeg)).toBe(false);
});
