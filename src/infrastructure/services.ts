import { resolve } from 'node:path';
import { createBingoService } from '../application/bingo-service';
import { createBucketRepository } from './bucket-repository';
import { createFileBucket } from './file-bucket';

const names = [
  'lion','panda','rabbit','elephant','fox','koala','tiger','frog','penguin','bear',
  'monkey','hamster','dog','cat','mouse','cow','pig','horse','sheep','goat',
  'giraffe','zebra','hippo','rhino','camel','kangaroo','hedgehog','squirrel','otter',
  'raccoon','turtle','crocodile','flamingo','owl','dolphin','buffalo','cheetah','ostrich',
  null,null,null,null,'duck','beaver','seal','whale','polar-bear','snake','lizard','scorpion',
  'capybara','octopus','crab','meerkat',
];

const defaults = Object.fromEntries(names.flatMap((name,index) =>
  name ? [['animal-'+(index+1), '/data/animals/'+name+'-sprite-hd-10.png']] : [],
));
const statePath = resolve(/* turbopackIgnore: true */ process.env.BINGO_STATE_PATH ?? 'bingo-state.local.json');
const tempPath = statePath.endsWith('.json') ? statePath.replace(/\.json$/, '.tmp') : statePath+'.tmp';
export const bingo = createBingoService(createBucketRepository(createFileBucket(statePath,tempPath)),defaults);
