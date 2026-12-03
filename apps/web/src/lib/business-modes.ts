export const businessModes=["ingredients","b2c","agriculture","wholesale","manufacturing","contract","private_label","packaging","trade","machinery","d2c","multipurpose"] as const;
export type BusinessMode=typeof businessModes[number];
export const operationalModes:readonly BusinessMode[]= ["ingredients","b2c","d2c","agriculture","wholesale","manufacturing","contract","private_label","packaging","trade","multipurpose"];
export type ModeState={mode:BusinessMode;revision:number;capabilities:string[]};
export const defaultMode:ModeState={mode:"multipurpose",revision:1,capabilities:["ingredient_rfq","agriculture","trade","contract","private_label","laboratory","packaging","b2c","d2c"]};
export function isMode(value:unknown):value is BusinessMode{return typeof value==="string"&&businessModes.some(mode=>mode===value)}
export function isModeState(value:unknown):value is ModeState{
 if(!value||typeof value!=="object")return false;
 const row=value as ModeState;return isMode(row.mode)&&Number.isInteger(row.revision)&&row.revision>0&&Array.isArray(row.capabilities)&&row.capabilities.every(v=>typeof v==="string");
}

/** Public navigation only. Never use this fallback for permissions or live data access. */
export function publicDisplayCapabilities(mode:ModeState|null):readonly string[]{
 return mode?.capabilities??defaultMode.capabilities;
}
