import type {ViewConfig} from '../simulation-state';
import type {CraftId} from './lod';
import {focusPatch} from '../focus';
import {satelliteAvailable} from '../satellites';
import {deepSpaceAvailable,isDeepSpaceId} from './positions';

export function observatoryAvailable(id:CraftId,time:number){return isDeepSpaceId(id)?deepSpaceAvailable(id,time):satelliteAvailable(time,id);}
/** A true-size nearby tracking view. Clock, layout and other views stay caller-owned. */
export function observatoryFocusPatch(view:ViewConfig,id:CraftId,time:number):Partial<ViewConfig>{
  if(!observatoryAvailable(id,time))throw Error('This observatory has not launched at the selected date.');
  if(isDeepSpaceId(id))return focusPatch(view,id);
  const satelliteSizes={...view.satelliteSizes,[id]:1};
  return {...focusPatch({...view,satelliteSizes},id),satelliteSizes};
}
