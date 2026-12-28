import type {ViewConfig} from '../simulation-state';
import type {CraftId} from './lod';
import {isDeepSpaceId} from './positions';

/** Preserve the original Hubble/ISS selection in existing saved views. New
 * deep-space preferences default to visible and remain independent per view. */
export function observatoryEnabled(view:ViewConfig,id:CraftId):boolean{
  return isDeepSpaceId(id)?view.observatoryVisibility?.[id]??true:view.satellites?.includes(id)??true;
}
export function observatoryVisibilityPatch(view:ViewConfig,id:CraftId,enabled:boolean):Partial<ViewConfig>{
  if(isDeepSpaceId(id))return {observatoryVisibility:{...view.observatoryVisibility,[id]:enabled}};
  const selected=view.satellites??['hubble','iss'];
  return {satellites:enabled?[...new Set([...selected,id])]:selected.filter(other=>other!==id)};
}
