import type { MethodId, RunParams } from '../methods/defs';
import { Step } from '../algorithms/types';

export type RootStackParamList = {
  Home: undefined;
  Method: { id: MethodId };
  Steps: { title: string; steps: Step[] };
  Animate: { title: string; steps: Step[]; id: MethodId; params: RunParams; output: string };
  NoKey: undefined;
  Settings: undefined;
};
