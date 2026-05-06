import { _decorator, Component, Label, Sprite, UIOpacity, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

const LOG_TAG = '[hist][dlg]';
type TalkSide = 'left' | 'right';

@ccclass('NpcTalkBubbleComp')
export class NpcTalkBubbleComp extends Component {
    @property(Label)
    contentText: Label = null!;

    private _uiOpacity: UIOpacity = null!;
    private _bubbleSprite: Sprite | null = null;
    private _fullText: string = '';
    private _typingIndex: number = 0;
    private _isTyping: boolean = false;
    private _onComplete: (() => void) | null = null;

    onLoad() {
        this._uiOpacity = this.getComponent(UIOpacity) || this.addComponent(UIOpacity);
        this._bubbleSprite = this.getComponent(Sprite);
        this.node.active = false;
        console.log(`${LOG_TAG}[bubble] onLoad node=${this.node.name}, hasSprite=${!!this._bubbleSprite}, hasLabel=${!!this.contentText}`);
    }

    /**
     * 打字机显示逻辑
     */
    public playTalk(text: string, pos: Vec3, speed: number = 0.08, side: TalkSide = 'left', onComplete: (() => void) | null = null) {
        this.node.active = true;
        this.node.setPosition(pos);
        this.applySide(side);
        this.unscheduleAllCallbacks();

        this._fullText = text;
        this._typingIndex = 0;
        this._isTyping = text.length > 0;
        this._onComplete = onComplete;

        if (!this.contentText) {
            console.warn(`${LOG_TAG}[bubble] contentText is missing, cannot play text="${text}"`);
            this._isTyping = false;
            return;
        }

        this.contentText.string = '';

        console.log(`${LOG_TAG}[bubble] play side=${side}, textLen=${text.length}, speed=${speed}, pos=(${pos.x}, ${pos.y}, ${pos.z})`);

        if (text.length <= 0) {
            this.finishTyping();
            return;
        }

        this.schedule(() => {
            if (this._typingIndex < this._fullText.length) {
                this.contentText.string += this._fullText[this._typingIndex];
                this._typingIndex++;
            }

            if (this._typingIndex >= this._fullText.length) {
                this.finishTyping();
            }
        }, speed, text.length - 1, 0);
    }

    private applySide(side: TalkSide) {
        const scaleX = side === 'right' ? -1 : 1;
        this.node.setScale(new Vec3(scaleX, 1, 1));

        // 气泡节点镜像后，文字节点再反向镜像，避免字也变反。
        if (this.contentText) {
            this.contentText.node.setScale(new Vec3(scaleX, 1, 1));
        }

        if (!this._bubbleSprite) {
            console.warn(`${LOG_TAG}[bubble] sprite missing node=${this.node.name}, mirror still applied to node`);
        }

        console.log(`${LOG_TAG}[bubble] apply side=${side}, scaleX=${scaleX}`);
    }

    public isTyping(): boolean {
        return this._isTyping;
    }

    public completeTyping() {
        if (!this._isTyping || !this.contentText) {
            return;
        }

        this.unscheduleAllCallbacks();
        this.contentText.string = this._fullText;
        this._typingIndex = this._fullText.length;
        console.log(`${LOG_TAG}[bubble] typing skipped to end`);
        this.finishTyping();
    }

    public hide() {
        this.unscheduleAllCallbacks();
        this._isTyping = false;
        this._onComplete = null;
        this.node.active = false;

        if (this.contentText) {
            this.contentText.string = '';
        }

        console.log(`${LOG_TAG}[bubble] hide`);
    }

    private finishTyping() {
        if (!this._isTyping && !this._onComplete) {
            return;
        }

        this.unscheduleAllCallbacks();
        this._typingIndex = this._fullText.length;
        this._isTyping = false;
        console.log(`${LOG_TAG}[bubble] typing complete`);

        const onComplete = this._onComplete;
        this._onComplete = null;

        if (onComplete) {
            onComplete();
        }
    }
}


