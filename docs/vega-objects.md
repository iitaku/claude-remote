# Vega のオブジェクトと関係

Vega のオブジェクトがどう結びつき、Agent が何に届くか、誰が何をできるかを、1 か所にまとめたものです。Grill の記録（`docs/grill/task-agent-01.md` から `12`）の決定をもとにしています。

もとの決定と経緯は Grill の記録にあります。この文書は結論だけを書きます。

## 原則

1. **定義が同じなら、同じように動く。** Agent がどう動くかは Agent の定義が決め、どこで何に届くかは Sandbox の定義が決めます。Instance を起動する人によって、Agent の動きが変わりません。
2. **境界は Sandbox の定義にある。** Agent が届く範囲は、Sandbox の定義が書いた Connector と Storage だけで決まります。Instance は、その定義を実体にしたものです。
3. **誰の権限で動くかは、Connector が表す。** 主体という概念は置きません。Instance も持ち主を持ちません。
4. **新しい仕組みをむやみに足さない。**

## オブジェクト

| オブジェクト | 意味 |
|---|---|
| Workspace | User の集まり。リポジトリを 1 つ持ち、Agent の定義、Skill、Sandbox、知識をそこに置く |
| User | Vega を使う人 |
| Task | 1 つのやりたいことを表す単位。一続きのやり取り 1 つでできている |
| Agent | 定義。どう動くか（Instructions、Model、Skill と Memory の使い方、どの Agent Harness で動くか）を持つ |
| Agent Harness | Instance の中で実際に動くプログラム（OpenCode、Claude Code、Codex） |
| Sandbox | 定義。Agent が動く環境と、その制限を書く。コンテナイメージ、Connector、Storage を持つ |
| Instance | Sandbox のあるバージョンから、Runner の上に立ち上げた環境。Agent が動く場所 |
| Runner | Instance を載せる機器。Vega-hosted と Self-hosted がある |
| Connector | Agent を外部サービスにつなぐ、設定済みの接続。名前、種類、資格情報 1 つ、共有先、権限の上限を持つ |
| Storage | Agent が使うファイルの置き場 |
| Skill | Agent Harness に入れて使う手順の記述 |
| Memory | Workspace に 1 つある知識の仕組み |

- Connector は種類ではなく実体です。Workspace に、同じ種類の Connector を複数置けます（たとえば、チームで使う GitLab の Connector と、個人の GitLab の Connector）。
- 資格情報は Connector の中身です。Connector を選べば、資格情報も決まります。
- Session と Requirement は、語として置きません。

## 関係

![Vega のオブジェクトと関係](vega-objects.png)

色付きの線は、Connector の共有先の重なりが、Instance を起動できる人と使える人を決めることを示します。同じ関係を Mermaid でも書いておきます。

```mermaid
flowchart LR
  User["User"]
  Ext["外部サービス"]

  subgraph WS["Workspace"]
    Task["Task<br/>一続きのやり取り"]
    Agent["Agent<br/>定義。なくてもよい"]
    Sandbox["Sandbox<br/>定義。環境と制限"]
    Instance["Instance<br/>Agent が動く環境"]
    Runner["Runner"]
    Connector["Connector<br/>種類・資格情報・共有先"]
    Storage["Storage<br/>ディレクトリと操作"]
    Skill["Skill"]
    Memory["Memory"]
  end

  User -- "ターンを始める" --> Task
  User -- "作り、共有先を決める" --> Connector
  Task -- "指す" --> Sandbox
  Task -- "動く" --> Instance
  Task -- "Agent（0 か 1）" --> Agent
  Instance -- "立ち上げ元（バージョン）" --> Sandbox
  Instance -- "載る" --> Runner
  Sandbox -- "定義に書く（権限つき）" --> Connector
  Sandbox -- "定義に書く" --> Storage
  Agent -- "使うものを選ぶ" --> Skill
  Agent -- "使うものを選ぶ" --> Memory
  Connector -- "資格情報を付加する" --> Ext
  Connector == "共有先の重なりが、起動できる人と使える人を決める" ==> Instance
```

| 関係 | 多重度 | 補足 |
|---|---|---|
| User → Workspace（所属） | 多対多 | |
| Task → Workspace（所属） | 多対 1 | |
| Task → Sandbox（指す） | 多対 1 | どの Sandbox で動くか。名前で指す。バージョンは Task では持たない |
| Task → Instance（動く） | 多対 0 か 1 | いま実際に動いている場所。Task が指す Sandbox から立ち上げた Instance。再開のときに別の Instance に替えられる |
| Task → Agent | 多対 0 か 1 | シェルで始めた Task は Agent を指さない |
| Task → Task（親） | 多対 1 | サブエージェントの子の Task。Board に載るかどうかは親と同じ |
| Instance → Sandbox のバージョン | 多対 1 | |
| Instance → Runner | 多対 1 | |
| Sandbox → Connector | 多対多 | 定義が名前で指す。権限（read / read-write）を、Connector の上限の中で付ける |
| Sandbox → Storage | 多対多 | 定義がディレクトリと操作を書く |
| Connector → User（作った人） | 多対 1 | |
| Connector → User（共有先） | 多対多 | `自分だけ`、`選んだ User`、`Workspace の全員` |

## 定義と実体

Vega には、定義と実体の組が 2 つあります。

| 定義 | 決めること | 実体 |
|---|---|---|
| Agent | どう動くか | Task |
| Sandbox | どこで、何に届くか | Instance |

Task は、どの Agent で動くかと、どの Sandbox で動くかを持ちます。Instance は、Task がいま実際に動いている場所を示すだけです。Instance がなくなっても、Task は同じ Sandbox から立ち上げた別の Instance で続けられます。

定義はどちらも Workspace のリポジトリにあり、バージョンを持ちます。Workspace のリポジトリを書ける人なら、誰でも作り、変えられます。定義ごとの持ち主は置きません。

## Sandbox の定義が決めるもの

- コンテナイメージ。入っている Agent Harness とバージョンは、イメージで決まります。
- 機器上のファイルとネットワークの制限。
- Connector。名前で指し、権限（read / read-write）を付けます。
- Storage。ディレクトリと操作を書きます。

Instance を起動するとき、Connector と Storage について人が選ぶものはありません。同じ Sandbox のバージョンからは、誰が起動しても、同じものに同じ資格情報で届く Instance ができます。

Instance は Sandbox のバージョンに留められているので、Connector と Storage は起動後に変わりません。変えたいときは、Sandbox の定義を変えて、新しい Instance を起動します。

### バージョン

- バージョンを留めるのは Instance です。Task は Sandbox を名前で指し、自分ではバージョンを持ちません。Task が動いているバージョンは、その Instance のバージョンです。
- Instance を起動するときは、何も指定しなければ最新のバージョンになります。古いバージョンで動かしたいときは、起動するときにバージョンを指定します。
- Sandbox の定義が変わっても、動いている Instance と Task には何も起きません。新しく起動する Instance だけが新しいバージョンになります。Instance の画面には、新しいバージョンがあることを示します。
- 定義の変更は、これから起動する Instance に反映されます。Connector の変更（共有先、削除）は、動いている Instance にもすぐ反映されます。Connector を定義から外しても、古い Instance では届き続けます。すぐに止めたいときは、Connector の共有先を狭めるか、Connector を消します。

### 個人用の Sandbox

- 自分の資格情報で動かしたい人は、自分の Connector を作り、それを指す Sandbox の定義を作ります。
- 置き場は分けません。個人用の Sandbox も Workspace のリポジトリに置き、定義は全員に見えます。定義に書かれるのは Connector の名前と権限だけで、資格情報の中身は入りません。
- 個人用かどうかは、指している Connector の共有先から決まるだけです。「個人用の Sandbox」という種類はありません。
- Sandbox を選ぶ画面では、自分が起動できるものを先に並べ、起動できないものは理由つきで示します。
- イメージが同じで Connector の組だけが違う Sandbox も、1 つずつ全部書きます。元になる Sandbox を指す書き方は、いまは置きません。

## Skill と Memory

- Workspace の Skill と Memory は、どの Instance にもすべて届きます。Instance を起動するときに選びません。
- 届いているもののうちどれを使うかは、Task の Agent の定義が決めます。
- シェルで始めた Task は Agent の定義を持たないので、届いているものを絞らずに使えます。
- Instance ごとに付け外しする操作は、いまは置きません。

## Connector

- Connector は、Workspace の User なら誰でも作れます。名前、種類（GitLab、GitHub、Google Drive、Web 検索）、資格情報 1 つ、共有先、権限の上限を持ちます。
- 共有先、権限の上限、資格情報を変えられるのは、作った人だけです。消せるのは、作った人と Workspace Owner です。
- 共有先は、その Connector を使える人を表します。3 通りあります。
  - `自分だけ`
  - `選んだ User`。画面では Workspace の User の一覧から選びます。Vega は User の ID で持ち、コマンドや設定ファイルではメールアドレスで書きます。
  - `Workspace の全員`
- 資格情報の中身は Instance の中に置かれず、Agent からは見えません。Agent が外部サービスに届くとき、Vega が付加します。
- Connector が届く範囲は、その資格情報で見える範囲です。範囲を絞りたいときは、狭い権限の資格情報で Connector を作り、Sandbox の定義からそれを指します。
- 権限の上限（read / read-write）は、その資格情報で何をさせてよいかを、作った人が決めるものです。Sandbox の定義は、その中で狭められるだけです。
- Agent が実際に使える権限は、Workspace の上限、Connector の上限、Sandbox の指定のうち、いちばん狭いものです。
- Workspace の設定に残るのは、Connector の種類ごとの有効・無効と、権限の上限です。
- 「資格情報」は Connector の項目の名前（トークンや OAuth の認可）で、独立したオブジェクトではありません。
- Workspace から抜けた User は、共有先からも外れます。Connector を作った人が抜けたら、その Connector は消えます。続けたいときは、別の人が同じ名前で作り直します。Sandbox の定義は名前で指しているので、直さずに済みます。

## Instance を起動できる人、使える人

- Sandbox が指しているすべての Connector の共有先の重なりが、その Sandbox から Instance を起動できる人で、できた Instance を使える人です。
- Connector を 1 つも指していない Sandbox は、Workspace の User 全員が起動でき、使えます。
- 共有先が `自分だけ` の Connector を指す Sandbox は、事実上その人専用になります。
- 使える人だけが、シェルをつなぎ、ターンを始められます。共有先は、ターンごとに、ターンを始めた人について確かめます。
- 共有先から外された人は、その時点でその Instance を使えなくなります。つないでいるシェルは切れ、その人が始めた動いているターンは止まります。中断理由は `Connector の共有先から外された` です。
- Connector を消すと、それを指している Sandbox から立ち上げた Instance では、その接続が使えなくなります。動いている Task は、Connector を使うところで失敗します。中断理由の値は足しません。
- Instance を停止・削除できるのは、作った人と Workspace Owner です。これは使える人とは別の決まりです。

## Task

### でき方

| でき方 | Agent | Sandbox | Board |
|---|---|---|---|
| New Task の画面、Chat、`vega task create`、Routine | 名前のある Agent を選ぶ | 選ぶ。Vega がその Sandbox から Instance を起動する | 載っている |
| 人が Instance のシェルで Agent Harness を起動する | 指さない | その Instance の Sandbox を記録する | 載っていない |

- シェルで始めた Task は、使った Agent Harness、Model、Skill を Task の記録として残します。Agent の定義が欲しくなったら、Task の画面から、その記録をもとに作ります。
- シェルで始めた Task の Agent の欄には、Agent Harness の名前（たとえば `Claude Code`）を出します。定義の名前ではないと分かるように見た目を変え、横に「Agent の定義を作る」を置きます。
- Board に載っていない Task は、ステータスも列も持ちません。操作できるのは始めた本人だけです。Task の一覧から Board に載せられます。
- Agent の定義が書いた Agent Harness が Sandbox に入っていなければ、Task を動かせません。

### 止まり方と再開

- Instance を停止・削除すると、その上の Board の Task は `Backlog` に戻ります。Vega が自動で動かし直すことはありません。
- `Backlog` から `Todo` に移すと再開します。Instance が削除されていれば、Task が指す Sandbox から立ち上げた Instance を選び直すか、新しく起動します。新しく起動した Instance は、指定しなければ、そのときの最新のバージョンになります。
- やり取りの記録は Vega が持ち、成果物は Storage に残ります。Instance を替えても、同じやり取りが続きます。
- Task の Sandbox は、`Backlog` にある間は替えられます。作業の途中で別の Connector が要るとなったら、Task を止め、それを持つ Sandbox に替え、`Todo` に移します。

### Board の Task を操作できる人

| 操作 | できる人 |
|---|---|
| 見る | 誰でも |
| 列を移す、タイトルを変える、止める | 誰でも |
| Agent を動かす（コメントで頼む、`Todo` に移して再開する） | その Instance を使える人 |

## 何が、どこで決まるか

| 決まること | 決めるもの |
|---|---|
| Agent がどう動くか | Agent の定義 |
| Agent が届く外部の範囲 | Sandbox の定義が指す Connector と権限。その Connector の資格情報で見える範囲 |
| Connector でできる操作 | Workspace の上限、Connector の上限、Sandbox の指定のうち、いちばん狭いもの |
| Agent が触れるファイル | Sandbox の定義（Storage、機器上のファイルの制限）と、Runner のアクセス制御 |
| Agent が使う Skill と Memory | Agent の定義。定義がなければ、Workspace のものすべて |
| Instance を起動できる人、使える人 | Sandbox が指す Connector の共有先の重なり |
| Task をどの Instance で動かせるか | Task が指す Sandbox から立ち上げた Instance であること |
| Board の Task で Agent を動かせる人 | その Instance を使える人 |
| Task が動く Sandbox のバージョン | Instance を起動したときのバージョン |
| Instance を停止・削除できる人 | 作った人と Workspace Owner |
| Connector を変えられる人、消せる人 | 変えられるのは作った人。消せるのは作った人と Workspace Owner |
| Agent と Sandbox の定義を変えられる人 | Workspace のリポジトリを書ける人 |
| どの Runner で Instance を起動できるか | Runner の共有の設定 |

## 割り切り

- **結果を見ることは縛らない。** Connector の共有先が縛るのは、Agent を動かすことです。Task のやり取りの記録と成果物は、共有先外の人にも見えます。Storage に書かれたファイルも、その Storage を持つ別の Sandbox の Instance から読めます。
- **1 つの Instance の中は分けない。** 同じ Instance で動く Task は、ファイルと接続を共有します。
- **その場で Connector を足すことはできない。** 足したいときは、Sandbox の定義を変えるか、別の Sandbox を作ります。起動する人によって動きが変わらないことを優先しています。
- **Sandbox の数は増える。** 同じイメージで、Connector の組だけが違う Sandbox が並びます。

## 確かめていないこと

- この文書は、09 の後の `docs/spec.md` を読まずに書いています。仕様の文と食い違うところがあれば、仕様か Grill の記録を正とします。
- 次の点は、決定から導けると判断して書いたもので、問いとして答えをもらっていません。
  - Sandbox から Instance を起動できる人が、Connector の共有先の重なりで決まること
  - Connector を消したとき、共有先から外されたときの扱いを、前の決まりの読み替えで済ませていること
  - 止まった Task を再開するとき、同じ Sandbox から立ち上げた Instance に限ること
