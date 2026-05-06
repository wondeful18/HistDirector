# NPC 对话系统代码架构说明

## 文档目的

本文描述当前 NPC 对话系统第一版数据驱动重构后的代码架构。它主要说明有哪些文件、每个文件负责什么、关键函数如何协作，以及数据从 JSON 到画面显示的大致流向。

本文不是需求文档，也不是完整 API 手册。需求背景请看同目录下的 `npc_talk_spec.md`。

## 文件组成

当前 NPC 对话系统主要由以下文件组成：

- `NpcTalkTempCtrl1.ts`
- `NpcTalkActorComp.ts`
- `NpcTalkBubbleComp.ts`
- `NpcTalkTypes.ts`
- `assets/resources/dialogues/young_tiemuzhen_001.json`
- `assets/resources/characters/characters.json`
- `assets/resources/half_body/tiemuzhen_11.png`
- `assets/resources/half_body/zhamuhe_11.png`

其中，前三个是运行时组件，`NpcTalkTypes.ts` 是数据类型定义，`resources` 下的文件是运行时加载的数据和图片资源。

## 总体架构

当前系统可以理解为一个“通用对话播放器”：

```text
场景节点
  |
  | 绑定组件引用
  v
NpcTalkTempCtrl1
  |
  | 根据 dialogueId 加载
  v
对话 JSON + 角色 JSON + 半身像资源
  |
  | 解析成运行时角色数据
  v
NpcTalkActorComp  <---- 角色名、半身像、左右方向
NpcTalkBubbleComp <---- 台词文本、气泡位置、打字速度、说话方向
```

更完整的数据流如下：

```text
dialogueId
   |
   v
resources/dialogues/{dialogueId}.json
   |
   | 包含 actors、steps、timing、layout
   v
characters/characters.json
   |
   | characterId -> displayName + portrait path
   v
resources/half_body/*.png/spriteFrame
   |
   v
ResolvedActorData
   |
   +--> NpcTalkActorComp 显示角色
   |
   +--> NpcTalkTempCtrl1 查找 speakerId 对应左右方向
            |
            v
       NpcTalkBubbleComp 显示台词
```

## 组件关系图

```text
+--------------------------------------------------+
|                  Scene Node                       |
|                                                  |
|  +--------------------------------------------+  |
|  | NpcTalkTempCtrl1                           |  |
|  |                                            |  |
|  | - leftActor ----------------------------+  |  |
|  | - rightActor -------------------------+ |  |  |
|  | - bubble --------------------------+  | |  |  |
|  | - dialogueId                       |  | |  |  |
|  +------------------------------------|--|-|--+  |
|                                       |  | |     |
|        +------------------------------+  | |     |
|        v                                 | |     |
|  NpcTalkBubbleComp                       | |     |
|                                          | |     |
|              +---------------------------+ |     |
|              v                             |     |
|       NpcTalkActorComp                     |     |
|                                            |     |
|                +---------------------------+     |
|                v                                 |
|         NpcTalkActorComp                         |
+--------------------------------------------------+
```

## `NpcTalkTempCtrl1.ts`

这个文件目前仍保留原来的组件类名 `NpcTalkTempCtrl1`，目的是尽量不破坏 Cocos 场景里已经绑定的脚本组件。虽然名字还带有 `Temp`，但内部职责已经变成通用对话控制器。

### 主要职责

- 读取当前对话 id。
- 加载对话 JSON。
- 加载角色资料 JSON。
- 加载角色半身像资源。
- 把角色 id、显示名、半身像、左右槽位解析成运行时数据。
- 控制开场、播放、点击推进、结束退场。
- 把角色显示数据传给 `NpcTalkActorComp`。
- 把台词显示数据传给 `NpcTalkBubbleComp`。

### 场景属性

- `leftActor`：左侧角色显示组件。
- `rightActor`：右侧角色显示组件。
- `bubble`：对话气泡组件。
- `dialogueId`：当前要播放的对话 id，默认是 `young_tiemuzhen_001`。
- `characterCatalogPath`：角色资料路径，默认是 `characters/characters`。
- `leftBubbleX`：左侧说话时的默认气泡 x 坐标。
- `rightBubbleX`：右侧说话时的默认气泡 x 坐标。
- `bubbleY`：默认气泡 y 坐标。

如果对话 JSON 里配置了气泡布局，会优先使用 JSON 布局；否则才使用这些场景属性作为兜底。

### 关键状态

- `_dialogue`：当前加载完成的对话数据。
- `_actorsByCharacterId`：以角色 id 为 key 的运行时角色映射。
- `_currentIdx`：当前播放到第几个步骤。
- `_acceptInput`：当前是否接受点击推进。
- `_hasFinished`：当前对话是否已经进入结束流程。

### 关键函数

`start`

组件启动入口。它会先隐藏气泡，绑定点击事件，然后启动异步加载和播放流程。

`loadAndStartDialogue`

加载对话数据和角色数据，解析角色半身像，初始化播放状态，然后根据开场延迟进入角色入场流程。

`loadDialogue`

根据 `dialogueId` 加载对应的对话 JSON。

`loadCharacterCatalog`

加载角色总表 JSON。

`loadJson`

通用 JSON 加载函数，内部使用 Cocos 的 `resources.load`。

`resolveActors`

把对话数据中的出场角色和角色总表合并，生成运行时可用的角色数据。这里会处理角色显示名、半身像路径、左右槽位和 SpriteFrame。

`loadPortrait`

根据角色数据里的半身像路径加载 SpriteFrame。加载失败时不会中断对话，而是输出 warning。

`handleAdvanceInput`

处理点击推进。时间线锁定时忽略点击；气泡正在打字时补完当前句；当前句已完成时播放下一步。

`showOpeningActors`

根据左右槽位找到对应角色，让左右角色组件入场，然后等待首句延迟并开始播放第一句。

`playNextStep`

推进到下一条步骤。目前第一版只真正支持 `line` 类型。遇到暂不支持的步骤类型会输出 warning 并继续向后推进。

`executeLineStep`

执行一条台词步骤。它会找到说话角色，设置角色显示状态，计算气泡位置，然后调用气泡组件播放文本。

`getBubblePosition`

获取某一侧说话时的气泡坐标。优先读对话 JSON 里的布局配置，缺失时使用控制器属性兜底。

`finishScript`

进入结束流程。它会锁定输入，等待结束延迟，隐藏气泡，并让左右角色退场。

## `NpcTalkActorComp.ts`

这个文件负责单个 NPC 半身像和名字的视觉表现。它不关心剧情数据从哪里来，也不关心当前播放到第几句。

### 主要职责

- 显示角色名字。
- 显示角色半身像。
- 根据左右方向镜像角色节点。
- 修正名字文本方向，避免文字被镜像反转。
- 执行入场淡入。
- 执行退场淡出。

### 场景属性

- `portrait`：半身像 Sprite。
- `nameLabel`：角色名字 Label。

### 关键函数

`onLoad`

初始化透明度组件，并把角色节点设为隐藏状态。

`actorEnter`

接收角色显示数据，设置名字、半身像、方向，然后执行淡入。

`actorSet`

接收角色显示数据，立即刷新名字、半身像和方向。

`applyActorState`

内部函数，集中处理角色名字、半身像和左右镜像。

`actorLeave`

执行淡出，让角色离场。

## `NpcTalkBubbleComp.ts`

这个文件负责对话气泡和打字机效果。它不关心角色资料，也不关心完整时间线，只负责把某一句文本显示出来。

### 主要职责

- 显示当前台词。
- 按速度逐字显示。
- 支持点击时立即补完当前句。
- 根据说话方向镜像气泡。
- 隐藏气泡并清空文本。
- 在当前句打完后通知控制器。

### 场景属性

- `contentText`：气泡中的正文 Label。

### 关键状态

- `_fullText`：当前完整文本。
- `_typingIndex`：当前打到第几个字符。
- `_isTyping`：是否正在打字。
- `_onComplete`：当前句完成后的回调。

### 关键函数

`onLoad`

初始化透明度组件和气泡 Sprite 引用，并默认隐藏节点。

`playTalk`

显示气泡，设置位置和方向，按指定速度启动打字机。如果文本为空，会直接结束当前句。

`applySide`

根据说话方向镜像气泡，并再次镜像文字节点，避免文字反向。

`isTyping`

返回当前是否正在打字。

`completeTyping`

跳过打字过程，直接显示完整文本，并触发完成逻辑。

`hide`

停止所有打字调度，隐藏气泡，并清空文本。

`finishTyping`

内部完成逻辑。它会停止调度、标记打字结束，并执行当前句完成回调。

## `NpcTalkTypes.ts`

这个文件集中定义 NPC 对话系统的数据结构。它不包含运行逻辑，只描述各层之间传递的数据形状。

### 主要类型

`NpcTalkSide`

表示角色或气泡所在方向，目前支持 `left` 和 `right`。

`NpcTalkStepType`

表示时间线步骤类型。当前代码只实现了 `line`，但类型上预留了 `wait`、`actor`、`camera`、`choice`。

`NpcTalkActorSlotData`

描述某个角色出现在左侧还是右侧。

`NpcTalkTimingData`

描述开场、首句、结束等时间节奏。

`NpcTalkLayoutData`

描述对话布局，目前主要用于气泡坐标。

`NpcTalkLineStepData`

描述一条台词步骤，包括说话角色、文本和可选打字速度。

`NpcTalkDialogueData`

描述完整对话数据，包括 id、标题、默认速度、时间配置、布局、角色列表和步骤列表。

`NpcTalkCharacterData`

描述角色资料，包括角色 id、显示名和半身像路径。

`NpcTalkCharacterCatalogData`

描述角色总表。

`NpcTalkResolvedActorData`

描述已经被控制器解析完成的运行时角色数据，包含方向、角色 id、显示名、半身像路径和加载后的 SpriteFrame。

`NpcTalkActorDisplayData`

描述传给角色显示组件的数据，只包含视觉层真正需要的信息。

## JSON 数据文件

### `assets/resources/dialogues/young_tiemuzhen_001.json`

这是当前第一条数据驱动剧情。它描述少年铁木真与札木合的对话片段。

它包含：

- 对话 id。
- 标题。
- 默认打字速度。
- 开场、首句、结束等待时间。
- 左右气泡位置。
- 出场角色和左右槽位。
- 台词步骤。

### `assets/resources/characters/characters.json`

这是角色资料总表。当前包含：

- 少年铁木真。
- 札木合。

每个角色都配置了显示名和半身像资源路径。

### `assets/resources/half_body`

这个目录存放可被 `resources.load` 加载的半身像资源。

当前包含：

- `tiemuzhen_11.png`
- `zhamuhe_11.png`

## 播放时序图

```text
NpcTalkTempCtrl1.start
        |
        v
隐藏 Bubble，绑定点击事件
        |
        v
loadAndStartDialogue
        |
        +--> loadDialogue
        |
        +--> loadCharacterCatalog
        |
        +--> resolveActors
                 |
                 +--> loadPortrait
        |
        v
等待 openingDelay
        |
        v
showOpeningActors
        |
        +--> leftActor.actorEnter
        |
        +--> rightActor.actorEnter
        |
        v
等待 firstLineDelay
        |
        v
playNextStep
        |
        v
executeLineStep
        |
        +--> speaker.actorSet
        |
        +--> listener.actorSet
        |
        +--> bubble.playTalk
        |
        v
用户点击
        |
        +--> 正在打字：bubble.completeTyping
        |
        +--> 已打完：playNextStep
        |
        v
finishScript
        |
        +--> bubble.hide
        |
        +--> leftActor.actorLeave
        |
        +--> rightActor.actorLeave
```

## 数据依赖图

```text
young_tiemuzhen_001.json
   |
   +-- actors[].characterId
   |        |
   |        v
   |   characters.json
   |        |
   |        +-- displayName
   |        |
   |        +-- portrait path
   |                |
   |                v
   |        resources/half_body/*.png/spriteFrame
   |
   +-- steps[].speakerId
            |
            v
      _actorsByCharacterId
            |
            v
      speaker side + displayName + portrait
```

## 当前边界

当前第一版已经完成“数据驱动台词播放”的主链路，但仍有明确边界：

- 暂不真正执行 `wait`、`actor`、`camera`、`choice` 等非台词步骤。
- 暂不支持三个或更多同时可见角色。
- 暂不支持分支跳转。
- 暂不支持角色表情和姿态切换。
- 暂不支持编辑器侧的数据校验工具。
- 暂不支持远程剧情数据。

这些边界是后续扩展方向，不影响当前第一版目标。

## 命名说明

`NpcTalkTempCtrl1` 这个名字目前仍然保留，是为了避免破坏 Cocos Creator 场景里已经绑定的脚本组件。

从职责上看，它已经不再是临时控制器，而是通用对话 Director。后续如果场景迁移成本可控，可以再把类名和文件名统一改为 `NpcDialogueDirector`。

## 后续建议

下一轮比较自然的重构方向：

- 增加 `NpcDialogueDirector` 新类名，并处理旧组件迁移。
- 把数据加载逻辑拆成独立 loader。
- 把角色解析逻辑拆成 resolver。
- 增加非台词步骤执行器。
- 增加选择项 UI。
- 增加数据校验脚本，提前发现缺失角色、缺失图片、错误 speakerId。
