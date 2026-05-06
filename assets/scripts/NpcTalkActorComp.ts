import { _decorator, Component, Sprite, Label, UIOpacity, tween, Vec3 } from 'cc';
import type { NpcTalkActorDisplayData, NpcTalkSide } from './NpcTalkTypes';
const { ccclass, property } = _decorator;

const LOG_TAG = '[hist][dlg]';

@ccclass('NpcTalkActorComp')
export class NpcTalkActorComp extends Component {
    @property(Sprite)
    portrait: Sprite = null!;

    @property(Label)
    nameLabel: Label = null!;

    private _uiOpacity: UIOpacity = null!;

    onLoad() {
        this._uiOpacity = this.getComponent(UIOpacity) || this.addComponent(UIOpacity);
        this._uiOpacity.opacity = 0;
        console.log(`${LOG_TAG}[actor] onLoad node=${this.node.name}, hasPortrait=${!!this.portrait}, hasNameLabel=${!!this.nameLabel}`);
    }

    public actorEnter(data: NpcTalkActorDisplayData) {
        this.applyActorState(data);
        console.log(`${LOG_TAG}[actor] enter node=${this.node.name}, side=${data.side}, name=${data.displayName}`);
        tween(this._uiOpacity).to(0.4, { opacity: 255 }).start();
    }

    public actorSet(data: NpcTalkActorDisplayData) {
        this.applyActorState(data);
        console.log(`${LOG_TAG}[actor] set node=${this.node.name}, side=${data.side}, name=${data.displayName}`);
    }

    private applyActorState(data: NpcTalkActorDisplayData) {
        if (this.nameLabel) {
            this.nameLabel.string = data.displayName;
        } else {
            console.warn(`${LOG_TAG}[actor] nameLabel missing node=${this.node.name}, name=${data.displayName}`);
        }

        if (this.portrait && data.portrait) {
            this.portrait.spriteFrame = data.portrait;
        } else if (!this.portrait) {
            console.warn(`${LOG_TAG}[actor] portrait missing node=${this.node.name}, name=${data.displayName}`);
        }

        const side: NpcTalkSide = data.side;
        const scaleX = side === 'right' ? -1 : 1;
        this.node.setScale(new Vec3(scaleX, 1, 1));

        if (this.nameLabel) {
            this.nameLabel.node.setScale(new Vec3(scaleX, 1, 1));
        }
    }

    public actorLeave() {
        console.log(`${LOG_TAG}[actor] leave node=${this.node.name}`);
        tween(this._uiOpacity).to(0.4, { opacity: 0 }).start();
    }
}
