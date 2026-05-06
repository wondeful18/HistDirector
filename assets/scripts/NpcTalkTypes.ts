import type { SpriteFrame } from 'cc';

export type NpcTalkSide = 'left' | 'right';

export type NpcTalkStepType = 'line' | 'wait' | 'actor' | 'camera' | 'choice';

export type NpcTalkActorSlotData = {
    slot: NpcTalkSide;
    characterId: string;
};

export type NpcTalkTimingData = {
    openingDelay?: number;
    firstLineDelay?: number;
    finishDelay?: number;
};

export type NpcTalkVec3Data = {
    x: number;
    y: number;
    z?: number;
};

export type NpcTalkLayoutData = {
    bubble?: Partial<Record<NpcTalkSide, NpcTalkVec3Data>>;
};

export type NpcTalkLineStepData = {
    type?: 'line';
    speakerId: string;
    text: string;
    speed?: number;
};

export type NpcTalkUnsupportedStepData = {
    type: Exclude<NpcTalkStepType, 'line'>;
    [key: string]: unknown;
};

export type NpcTalkStepData = NpcTalkLineStepData | NpcTalkUnsupportedStepData;

export type NpcTalkDialogueData = {
    id: string;
    title?: string;
    defaultTypingSpeed?: number;
    timing?: NpcTalkTimingData;
    layout?: NpcTalkLayoutData;
    actors: NpcTalkActorSlotData[];
    steps: NpcTalkStepData[];
};

export type NpcTalkCharacterData = {
    id: string;
    displayName: string;
    portrait?: string;
};

export type NpcTalkCharacterCatalogData = {
    characters: NpcTalkCharacterData[];
};

export type NpcTalkResolvedActorData = {
    side: NpcTalkSide;
    characterId: string;
    displayName: string;
    portraitPath?: string;
    portrait?: SpriteFrame | null;
};

export type NpcTalkActorDisplayData = {
    side: NpcTalkSide;
    displayName: string;
    portrait?: SpriteFrame | null;
    active?: boolean;
};
