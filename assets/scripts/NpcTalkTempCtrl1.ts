import { _decorator, Component, JsonAsset, Node, resources, SpriteFrame, Vec3 } from 'cc';
import { NpcTalkActorComp } from './NpcTalkActorComp';
import { NpcTalkBubbleComp } from './NpcTalkBubbleComp';
import type {
    NpcTalkActorDisplayData,
    NpcTalkCharacterCatalogData,
    NpcTalkCharacterData,
    NpcTalkDialogueData,
    NpcTalkLineStepData,
    NpcTalkResolvedActorData,
    NpcTalkSide,
    NpcTalkStepData,
} from './NpcTalkTypes';

const { ccclass, property } = _decorator;
const LOG_TAG = '[hist][dlg]';

type ActorMap = Record<string, NpcTalkResolvedActorData>;

@ccclass('NpcTalkTempCtrl1')
export class NpcTalkTempCtrl1 extends Component {
    @property(NpcTalkActorComp)
    leftActor: NpcTalkActorComp = null!;

    @property(NpcTalkActorComp)
    rightActor: NpcTalkActorComp = null!;

    @property(NpcTalkBubbleComp)
    bubble: NpcTalkBubbleComp = null!;

    @property
    dialogueId: string = 'young_tiemuzhen_001';

    @property
    characterCatalogPath: string = 'characters/characters';

    @property
    leftBubbleX: number = -100;

    @property
    rightBubbleX: number = 100;

    @property
    bubbleY: number = 200;

    private _dialogue: NpcTalkDialogueData | null = null;
    private _actorsByCharacterId: ActorMap = {};
    private _currentIdx: number = 0;
    private _acceptInput: boolean = false;
    private _hasFinished: boolean = false;

    start() {
        if (this.bubble) {
            this.bubble.hide();
        }

        this.node.on(Node.EventType.TOUCH_END, () => {
            this.handleAdvanceInput();
        }, this);

        void this.loadAndStartDialogue();
    }

    private async loadAndStartDialogue() {
        try {
            const dialogue = await this.loadDialogue(this.dialogueId);
            const characterCatalog = await this.loadCharacterCatalog(this.characterCatalogPath);

            this._dialogue = dialogue;
            this._actorsByCharacterId = await this.resolveActors(dialogue, characterCatalog);
            this._currentIdx = 0;
            this._acceptInput = false;
            this._hasFinished = false;

            console.log(`${LOG_TAG}[ctrl] start dialogue=${dialogue.id}, title=${dialogue.title || ''}, stepLen=${dialogue.steps.length}`);
            this.scheduleOnce(() => {
                this.showOpeningActors();
            }, dialogue.timing?.openingDelay ?? 1);
        } catch (error) {
            console.warn(`${LOG_TAG}[ctrl] failed to start dialogue id=${this.dialogueId}`, error);
        }
    }

    private loadDialogue(dialogueId: string): Promise<NpcTalkDialogueData> {
        return this.loadJson<NpcTalkDialogueData>(`dialogues/${dialogueId}`);
    }

    private loadCharacterCatalog(path: string): Promise<NpcTalkCharacterCatalogData> {
        return this.loadJson<NpcTalkCharacterCatalogData>(path);
    }

    private loadJson<T>(path: string): Promise<T> {
        return new Promise((resolve, reject) => {
            resources.load(path, JsonAsset, (err, asset) => {
                if (err || !asset) {
                    reject(err || new Error(`Missing JsonAsset at ${path}`));
                    return;
                }

                resolve(asset.json as T);
            });
        });
    }

    private async resolveActors(dialogue: NpcTalkDialogueData, catalog: NpcTalkCharacterCatalogData): Promise<ActorMap> {
        const actorsById: ActorMap = {};
        const charactersById = this.createCharacterMap(catalog.characters || []);

        for (const actorSlot of dialogue.actors || []) {
            const character = charactersById[actorSlot.characterId];
            if (!character) {
                console.warn(`${LOG_TAG}[ctrl] missing character id=${actorSlot.characterId}`);
                continue;
            }

            const portrait = character.portrait ? await this.loadPortrait(character.portrait) : null;
            actorsById[actorSlot.characterId] = {
                side: actorSlot.slot,
                characterId: actorSlot.characterId,
                displayName: character.displayName,
                portraitPath: character.portrait,
                portrait,
            };
        }

        return actorsById;
    }

    private createCharacterMap(characters: NpcTalkCharacterData[]): Record<string, NpcTalkCharacterData> {
        const result: Record<string, NpcTalkCharacterData> = {};
        for (const character of characters) {
            result[character.id] = character;
        }

        return result;
    }

    private loadPortrait(path: string): Promise<SpriteFrame | null> {
        return new Promise((resolve) => {
            resources.load(path, SpriteFrame, (err, asset) => {
                if (err || !asset) {
                    console.warn(`${LOG_TAG}[ctrl] missing portrait path=${path}`, err);
                    resolve(null);
                    return;
                }

                resolve(asset);
            });
        });
    }

    private handleAdvanceInput() {
        if (!this._acceptInput) {
            console.log(`${LOG_TAG}[ctrl] input ignored, timeline is locked`);
            return;
        }

        if (this.bubble && this.bubble.isTyping()) {
            console.log(`${LOG_TAG}[ctrl] input while typing, complete current line`);
            this.bubble.completeTyping();
            return;
        }

        console.log(`${LOG_TAG}[ctrl] input next step`);
        this.playNextStep();
    }

    private showOpeningActors() {
        const leftActorData = this.getActorBySide('left');
        const rightActorData = this.getActorBySide('right');

        console.log(`${LOG_TAG}[ctrl] actors enter left=${leftActorData?.displayName || ''}, right=${rightActorData?.displayName || ''}`);

        if (this.leftActor && leftActorData) {
            this.leftActor.actorEnter(this.toActorDisplayData(leftActorData));
        } else {
            console.warn(`${LOG_TAG}[ctrl] missing left actor data or component during opening`);
        }

        if (this.rightActor && rightActorData) {
            this.rightActor.actorEnter(this.toActorDisplayData(rightActorData));
        } else {
            console.warn(`${LOG_TAG}[ctrl] missing right actor data or component during opening`);
        }

        const firstLineDelay = this._dialogue?.timing?.firstLineDelay ?? 2;
        this.scheduleOnce(() => {
            this._acceptInput = true;
            this.playNextStep();
        }, firstLineDelay);
    }

    private getActorBySide(side: NpcTalkSide): NpcTalkResolvedActorData | null {
        const actors = Object.keys(this._actorsByCharacterId).map((id) => this._actorsByCharacterId[id]);
        return actors.find((actor) => actor.side === side) || null;
    }

    public playNextStep() {
        if (!this._dialogue) {
            console.warn(`${LOG_TAG}[ctrl] cannot play step before dialogue is loaded`);
            return;
        }

        if (this._currentIdx >= this._dialogue.steps.length) {
            this.finishScript();
            return;
        }

        const data = this._dialogue.steps[this._currentIdx];
        const isLastStep = this._currentIdx >= this._dialogue.steps.length - 1;
        this._currentIdx++;

        if (!this.isLineStep(data)) {
            console.warn(`${LOG_TAG}[ctrl] unsupported step type=${data.type}`);
            this.playNextStep();
            return;
        }

        console.log(`${LOG_TAG}[ctrl] play step=${this._currentIdx - 1}, speaker=${data.speakerId}`);
        this.executeLineStep(data, isLastStep);
    }

    private isLineStep(data: NpcTalkStepData): data is NpcTalkLineStepData {
        return !data.type || data.type === 'line';
    }

    public executeLineStep(data: NpcTalkLineStepData, isLastStep: boolean = false) {
        const speaker = this._actorsByCharacterId[data.speakerId];
        if (!speaker) {
            console.warn(`${LOG_TAG}[ctrl] missing speaker actor speakerId=${data.speakerId}`);
            return;
        }

        const speakerComp = speaker.side === 'left' ? this.leftActor : this.rightActor;
        if (!speakerComp) {
            console.warn(`${LOG_TAG}[ctrl] missing speaker component side=${speaker.side}`);
            return;
        }

        speakerComp.actorSet(this.toActorDisplayData(speaker));

        const listener = this.getListenerActor(speaker.characterId);
        if (listener) {
            const listenerComp = listener.side === 'left' ? this.leftActor : this.rightActor;
            if (listenerComp) {
                listenerComp.actorSet(this.toActorDisplayData(listener));
            }
        }

        if (!this.bubble) {
            console.warn(`${LOG_TAG}[ctrl] missing bubble component`);
            return;
        }

        this.bubble.node.active = true;

        const bubblePos = this.getBubblePosition(speaker.side);
        const speed = data.speed ?? this._dialogue?.defaultTypingSpeed;
        console.log(`${LOG_TAG}[ctrl] bubble pos=(${bubblePos.x}, ${bubblePos.y}, ${bubblePos.z})`);

        this.bubble.playTalk(data.text, bubblePos, speed, speaker.side, isLastStep ? () => {
            console.log(`${LOG_TAG}[ctrl] last line complete`);
            this.finishScript();
        } : null);
    }

    private getListenerActor(speakerId: string): NpcTalkResolvedActorData | null {
        const actors = Object.keys(this._actorsByCharacterId).map((id) => this._actorsByCharacterId[id]);
        return actors.find((actor) => actor.characterId !== speakerId) || null;
    }

    private toActorDisplayData(data: NpcTalkResolvedActorData): NpcTalkActorDisplayData {
        return {
            side: data.side,
            displayName: data.displayName,
            portrait: data.portrait,
        };
    }

    private getBubblePosition(side: NpcTalkSide): Vec3 {
        const configuredPosition = this._dialogue?.layout?.bubble?.[side];
        if (configuredPosition) {
            return new Vec3(configuredPosition.x, configuredPosition.y, configuredPosition.z ?? 0);
        }

        const x = side === 'left' ? this.leftBubbleX : this.rightBubbleX;
        return new Vec3(x, this.bubbleY, 0);
    }

    private finishScript() {
        if (this._hasFinished || !this._dialogue) {
            return;
        }

        this._hasFinished = true;
        this._acceptInput = false;
        console.log(`${LOG_TAG}[ctrl] script finished total=${this._dialogue.steps.length}, wait before actors leave`);

        this.scheduleOnce(() => {
            if (this.bubble) {
                this.bubble.hide();
            }

            if (this.leftActor) {
                this.leftActor.actorLeave();
            }

            if (this.rightActor) {
                this.rightActor.actorLeave();
            }

            console.log(`${LOG_TAG}[ctrl] ending fade out started`);
        }, this._dialogue.timing?.finishDelay ?? 2);
    }
}
