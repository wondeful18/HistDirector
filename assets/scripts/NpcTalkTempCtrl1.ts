import { _decorator, Component, Node, Vec3 } from 'cc';
import { NpcTalkActorComp } from './NpcTalkActorComp';
import { NpcTalkBubbleComp } from './NpcTalkBubbleComp';
// 确保这个路径指向你刚才写的剧本文件
import { YoungTiemuzhenScript } from './YoungTiemuzhen'; 

const { ccclass, property } = _decorator;
const LOG_TAG = '[hist][dlg]';

type TalkSide = 'left' | 'right';

type TalkStep = {
    name: string;
    text: string;
    side: TalkSide;
    speed?: number;
};

@ccclass('NpcTalkTempCtrl1')
export class NpcTalkTempCtrl1 extends Component {
    @property(NpcTalkActorComp)
    leftActor: NpcTalkActorComp = null!;

    @property(NpcTalkActorComp)
    rightActor: NpcTalkActorComp = null!;

    @property(NpcTalkBubbleComp)
    bubble: NpcTalkBubbleComp = null!;

    private _currentIdx: number = 0;
    private _acceptInput: boolean = false;
    private _hasFinished: boolean = false;

    start() {
        // 校长：在这里下达第一道冲锋令！
        console.log(`${LOG_TAG}[ctrl] start scriptLen=${YoungTiemuzhenScript.length}`);

        if (this.bubble) {
            this.bubble.hide();
        }

        console.log(`${LOG_TAG}[ctrl] opening wait 1s before actors enter`);
        this.scheduleOnce(() => {
            this.showOpeningActors();
        }, 1);
        
        // 绑定一个全局点击，方便校长点一下鼠标换一句
        this.node.on(Node.EventType.TOUCH_END, () => {
            this.handleAdvanceInput();
        }, this);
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
        const leftName = this.getFirstNameBySide('left', '铁木真');
        const rightName = this.getFirstNameBySide('right', '札木合');

        console.log(`${LOG_TAG}[ctrl] actors enter left=${leftName}, right=${rightName}`);

        if (this.leftActor) {
            this.leftActor.actorEnter('left', leftName);
        } else {
            console.warn(`${LOG_TAG}[ctrl] missing leftActor during opening`);
        }

        if (this.rightActor) {
            this.rightActor.actorEnter('right', rightName);
        } else {
            console.warn(`${LOG_TAG}[ctrl] missing rightActor during opening`);
        }

        console.log(`${LOG_TAG}[ctrl] wait 2s before first bubble`);
        this.scheduleOnce(() => {
            this._acceptInput = true;
            this.playNextStep();
        }, 2);
    }

    private getFirstNameBySide(side: TalkSide, fallback: string): string {
        const step = (YoungTiemuzhenScript as TalkStep[]).find((item) => item.side === side);
        return step ? step.name : fallback;
    }

    public playNextStep() {
        if (this._currentIdx >= YoungTiemuzhenScript.length) {
            this.finishScript();
            return;
        }

        const data = YoungTiemuzhenScript[this._currentIdx] as TalkStep;
        const isLastStep = this._currentIdx >= YoungTiemuzhenScript.length - 1;
        console.log(`${LOG_TAG}[ctrl] play step=${this._currentIdx}, speaker=${data.name}, side=${data.side}`);
        this.executeStep(data, isLastStep);
        this._currentIdx++;
    }

    public executeStep(data: TalkStep, isLastStep: boolean = false) {
        const speaker = data.side === 'left' ? this.leftActor : this.rightActor;
        if (!speaker) {
            console.warn(`${LOG_TAG}[ctrl] missing speaker actor side=${data.side}`);
            return;
        }

        speaker.actorSet(data.side, data.name);
        
        const listener = data.side === 'left' ? this.rightActor : this.leftActor;
        if (listener) {
            listener.actorSet(data.side === 'left' ? 'right' : 'left', data.side === 'left' ? "札木合" : "铁木真");
        } else {
            console.warn(`${LOG_TAG}[ctrl] missing listener actor speakerSide=${data.side}`);
        }

        if (!this.bubble) {
            console.warn(`${LOG_TAG}[ctrl] missing bubble component`);
            return;
        }

        // 校长，关键在这里：先开启节点，再设坐标
        this.bubble.node.active = true; 

        let bubblePos = new Vec3(0, 0, 0); 
        if (data.side === "left") {
            // 尝试先放在屏幕中心偏上一点，确保能看到
            bubblePos.set(-100, 200, 0); 
        } else {
            bubblePos.set(100, 200, 0);
        }

        // 打印坐标，校长可以在控制台看看数值对不对
        console.log(`${LOG_TAG}[ctrl] bubble pos=(${bubblePos.x}, ${bubblePos.y}, ${bubblePos.z})`);
        
        this.bubble.playTalk(data.text, bubblePos, data.speed, data.side, isLastStep ? () => {
            console.log(`${LOG_TAG}[ctrl] last line complete`);
            this.finishScript();
        } : null);
    }

    private finishScript() {
        if (this._hasFinished) {
            return;
        }

        this._hasFinished = true;
        this._acceptInput = false;
        console.log(`${LOG_TAG}[ctrl] script finished total=${YoungTiemuzhenScript.length}, wait 2s before actors leave`);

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
        }, 2);
    }
}

