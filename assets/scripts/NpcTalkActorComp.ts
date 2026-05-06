import { _decorator, Component, Sprite, Label, UIOpacity, tween, Vec3 } from 'cc';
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
        this._uiOpacity.opacity = 0; // 初始埋伏（隐藏）
        console.log(`${LOG_TAG}[actor] onLoad node=${this.node.name}, hasPortrait=${!!this.portrait}, hasNameLabel=${!!this.nameLabel}`);
    }

    /**
     * 执行入场：控制镜像和淡入
     */
    public actorEnter(side: 'left' | 'right', name: string) {
        this.applyActorState(side, name);

        console.log(`${LOG_TAG}[actor] enter node=${this.node.name}, side=${side}, name=${name}`);
        tween(this._uiOpacity).to(0.4, { opacity: 255 }).start();
    }

    public actorSet(side: 'left' | 'right', name: string) {
        this.applyActorState(side, name);
        console.log(`${LOG_TAG}[actor] set node=${this.node.name}, side=${side}, name=${name}`);
    }

    private applyActorState(side: 'left' | 'right', name: string) {
        if(this.nameLabel) this.nameLabel.string = name;
        if (!this.nameLabel) {
            console.warn(`${LOG_TAG}[actor] nameLabel missing node=${this.node.name}, name=${name}`);
        }
        
        // 右边角色需要镜像
        const scaleX = side === 'right' ? -1 : 1;
        this.node.setScale(new Vec3(scaleX, 1, 1));
        
        // 修正名字文本，防止文字变反
        if (this.nameLabel) {
            this.nameLabel.node.setScale(new Vec3(scaleX, 1, 1));
        }
    }

    public actorLeave() {
        console.log(`${LOG_TAG}[actor] leave node=${this.node.name}`);
        tween(this._uiOpacity).to(0.4, { opacity: 0 }).start();
    }
}


