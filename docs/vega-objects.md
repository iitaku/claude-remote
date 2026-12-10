# Vega のオブジェクトと関係

Vega のオブジェクトがどう結びつき、Agent が何に届くか、誰が何をできるかを、1 か所にまとめたものです。Grill の記録（`docs/grill/task-agent-01.md` から `09`）と、2026-12-08 から 12-10 の回（`task-agent-10.md`）の決定をもとにしています。

もとの決定と経緯は Grill の記録にあります。この文書は結論だけを書きます。

## 原則

1. **境界は Instance にある。** Agent が届く範囲は、その Instance に付いているものだけで決まります。
2. **環境が提供するものと、仕事が必要とするものを別々に持ち、突き合わせる。** Instance は提供するものを持ち、Task は必要なものを示します。
3. **誰の権限で動くかは、資格情報が表す。** 主体という概念は置きません。Instance も持ち主を持ちません。
4. **新しい仕組みをむやみに足さない。**

## オブジェクト

| オブジェクト | 意味 |
|---|---|
| Workspace | User の集まり。リポジトリを 1 つ持ち、Agent の定義、Skill、Sandbox、知識をそこに置く |
| User | Vega を使う人 |
| Task | 1 つのやりたいことを表す単位。一続きのやり取り 1 つでできている |
| Agent | 定義。どう動くか（Instructions、Model、Skill と Memory の使い方、どの Agent Harness で動くか）を持つ |
| Agent Harness | Instance の中で実際に動くプログラム（OpenCode、Claude Code、Codex） |
| Sandbox | 環境の定義。コンテナイメージに Agent Harness が入っている |
| Instance | Sandbox のあるバージョンから、Runner の上に立ち上げた環境。Agent が動く場所 |
| Runner | Instance を載せる機器。Vega-hosted と Self-hosted がある |
| Connector | Agent を外部サービスにつなぐ手段（GitLab、GitHub、Google Drive、Web 検索） |
| 資格情報 | Connector が外部サービスに届くときに使うトークンや認可。設定した人と範囲を持つ |
| Storage | Agent が使うファイルの置き場 |
| Skill | Agent Harness に入れて使う手順の記述 |
| Memory | Workspace に 1 つある知識の仕組み |

Session と Requirement は、語として置きません。Task は一続きのやり取りそのもので、必要なものは「Task に必要な Connector と Storage」と文で書きます。

## 関係

![Vega のオブジェクトと関係](vega-objects.png)

色付きの線は、資格情報の範囲の重なりが Instance を使える人を決めることを示します。同じ関係を Mermaid でも書いておきます。

```mermaid
flowchart LR
  User["User"]
  Ext["外部サービス"]

  subgraph WS["Workspace"]
    Task["Task<br/>一続きのやり取り"]
    Agent["Agent<br/>定義。なくてもよい"]
    Instance["Instance<br/>Agent が動く環境"]
    Sandbox["Sandbox"]
    Runner["Runner"]
    Cred["資格情報<br/>設定した人・範囲"]

    subgraph Fixed["起動時に固定（境界を決める）"]
      Connector["Connector<br/>権限つき"]
      Storage["Storage<br/>ディレクトリと操作"]
    end

    subgraph Mutable["後から付け外しできる"]
      Skill["Skill"]
      Memory["Memory"]
    end
  end

  User -- "ターンを始める" --> Task
  User -- "設定し、範囲を決める" --> Cred
  Task -- "指す（必要な Connector と<br/>Storage がそろうこと）" --> Instance
  Task -- "Agent（0 か 1）" --> Agent
  Instance -- "付いている" --> Fixed
  Instance -- "付いている" --> Mutable
  Instance -- "立ち上げ元" --> Sandbox
  Instance -- "載る" --> Runner
  Agent -- "定義が書いたものを付ける" --> Mutable
  Connector -- "1 つ選ぶ" --> Cred
  Cred -- "Vega が付加する" --> Ext
  Cred == "範囲の重なりが、使える人を決める" ==> Instance
```

| 関係 | 多重度 | 補足 |
|---|---|---|
| User → Workspace（所属） | 多対多 | |
| Task → Workspace（所属） | 多対 1 | |
| Task → Instance（指す） | 多対 1 | 1 つの Instance でいくつ Task を動かすかは、使う人の裁量。再開のときに別の Instance に替えられる |
| Task → Agent | 多対 0 か 1 | シェルで始めた Task は Agent を指さない |
| Task → Task（親） | 多対 1 | サブエージェントの子の Task。Board に載るかどうかは親と同じ |
| Instance → Sandbox のバージョン | 多対 1 | |
| Instance → Runner | 多対 1 | |
| Instance → Connector | 多対多 | 起動時に固定。Connector ごとに権限と資格情報を 1 つ選ぶ |
| Instance → Storage | 多対多 | 起動時に固定 |
| Instance → Skill、Memory | 多対多 | 後から付け外しできる |
| 資格情報 → User（設定した人） | 多対 1 | 1 人が同じ Connector に設定できるのは 1 つ |
| 資格情報 → User（範囲） | 多対多 | `自分だけ`、`選んだ User`、`Workspace の全員` |

## Instance に付けるもの

付けるものは 2 種類に分かれます。

| 種類 | もの | いつ決まるか |
|---|---|---|
| 境界を決めるもの | Connector、資格情報、Storage | 起動するときに決まり、後から足したり外したりしない。変えたいときは新しい Instance を起動する |
| 境界を決めないもの | Skill、Memory | 明示して付ける。動いている Instance でも付け外しできる |

- 境界を決めるものを固定にする理由は、外すと使える人が広がって残ったデータに触れられ、足すといま使っている人が締め出されるからです。
- Skill と Memory は、付けても外しても、誰が入れるか、何に届くかが変わりません。
- Skill と Memory は、起動したときは指定したものだけが付きます。指定しなければ空です。過剰に付いていることによる文脈の汚れを避けるためです。
- Vega が Task のために Instance を起動するときは、その Task の Agent の定義が書いた Skill と Memory が付きます。
- Skill と Memory の付け外しは、その Instance で動いている Task すべてに効きます。Task ごとには分けません。
- Instance に入っている Agent Harness とバージョンは、Sandbox のコンテナイメージで決まります。Vega が起動のときに入れるのは Plugin だけです。

## 資格情報

- 資格情報は 1 種類です。Workspace の User が Connector ごとに設定します。
- 資格情報は、設定した人と範囲を持ちます。もとの資格情報が誰のものかと、Workspace の中で誰が選べるかは、別々です。
- 範囲は 3 通りです。設定した人が決め、後から変えられます。
  - `自分だけ`
  - `選んだ User`
  - `Workspace の全員`
- Instance は「どの資格情報か」を持ち、中身は持ちません。中身は Instance の中に置かれず、Agent からは見えません。Agent が外部サービスに届くとき、Vega が付加します。
- Connector が届く範囲は、選んだ資格情報で見える範囲です。Instance ごと、Workspace ごとに範囲を絞る仕組みは置きません。絞りたいときは、狭い権限の資格情報を用意して、それを選びます。
- Workspace の設定に残るのは、Connector の有効・無効と、権限の上限（read / read-write）です。

## Instance を使える人

- Instance は、使える人の設定を自分では持ちません。付いているすべての資格情報の範囲の重なりが、その Instance を使える人です。
- 資格情報が 1 つも付いていなければ、Workspace の User 全員が使えます。
- 重なりが空になる資格情報の組み合わせは、起動するときに選べません。
- 使える人だけが、シェルをつなぎ、ターンを始め、Skill と Memory を付け外しできます。
- 範囲は、ターンごとに、ターンを始めた人について確かめます。
- 範囲から外された人は、その時点でその Instance を使えなくなります。つないでいるシェルは切れ、その人が始めた動いているターンは止まります。中断理由は `資格情報の範囲から外された` です。
- 資格情報を消すと、それを持っている Instance では、その Connector が使えなくなります。その Connector を必要とする Task は、突き合わせで合わなくなります。
- Instance を停止・削除できるのは、作った人と Workspace Owner です。これは使える人とは別の決まりです。

## Task

### でき方

| でき方 | Agent | Board | Instance |
|---|---|---|---|
| New Task の画面、Chat、`vega task create`、Routine | 名前のある Agent を選ぶ | 載っている | Vega が起動する。資格情報は、Task を作った人か Routine を設定した人が選ぶ |
| 人が Instance のシェルで Agent Harness を起動する | 指さない | 載っていない | 起動した Instance |

- シェルで始めた Task は、使った Agent Harness、Model、Skill を Task の記録として残します。Agent の定義が欲しくなったら、Task の画面から、その記録をもとに作ります。
- シェルで始めた Task は、始めた Instance が持つ Connector と Storage を、必要なものとして記録します。
- Board に載っていない Task は、ステータスも列も持ちません。操作できるのは始めた本人だけです。Task の一覧から Board に載せられます。

### 突き合わせ

- Task は、必要な Connector（権限つき）と Storage を示します。Instance がそれをそろえていれば、その Instance で動かせます。
- Instance が必要より多くを持っていても、Task は動きます。Task は、必要と示していないものにも触れられます。境界は Instance にあります。
- Skill と Memory は、突き合わせの対象にしません。Agent の定義が書いたものが付いていなければ、付けてから動かします。
- Agent の定義が書いた Agent Harness が Sandbox に入っていなければ、Task を動かせません。

### 止まり方と再開

- Instance を停止・削除すると、その上の Board の Task は `Backlog` に戻ります。Vega が自動で動かし直すことはありません。
- `Backlog` から `Todo` に移すと再開します。Instance が削除されていれば、移す前に、必要な Connector と Storage がそろっている Instance を選び直します。
- やり取りの記録は Vega が持ち、成果物は Storage に残ります。Instance を替えても、同じやり取りが続きます。
- Task に必要な Connector と Storage は、`Backlog` にある間はいつでも書き換えられます。作業の途中で必要なものが増えたら、Task を止め、書き換え、`Todo` に移して合う Instance を選びます。

### Board の Task を操作できる人

| 操作 | できる人 |
|---|---|
| 見る | 誰でも |
| 列を移す、タイトルを変える、止める | 誰でも |
| Agent を動かす（コメントで頼む、`Todo` に移して再開する） | その Instance を使える人 |
| 自分の Instance に移して再開する | 誰でも。その人が選べる資格情報で動く |

## 何が、どこで決まるか

| 決まること | 決めるもの |
|---|---|
| Agent が届く外部の範囲 | Instance に付いた Connector と権限、選んだ資格情報で見える範囲 |
| Agent が触れるファイル | Instance に付いた Storage、Sandbox と Runner のアクセス制御 |
| Agent が使う Skill と Memory | Instance に付いているもの |
| Instance を使える人 | 付いている資格情報の範囲の重なり |
| 資格情報を選べる人 | 資格情報の範囲 |
| Task をその Instance で動かせるか | 必要な Connector と Storage がそろっていること |
| Board の Task で Agent を動かせる人 | その Instance を使える人 |
| Instance を停止・削除できる人 | 作った人と Workspace Owner |
| どの Runner で Instance を起動できるか | Runner の共有の設定 |

## 割り切り

- **結果を見ることは縛らない。** 資格情報の範囲が縛るのは、Agent を動かすことです。Task のやり取りの記録と成果物は、範囲外の人にも見えます。Storage に書かれたファイルも、その Storage を付けた別の Instance から読めます。
- **1 つの Instance の中は分けない。** 同じ Instance で動く Task は、ファイル、Skill、Memory、資格情報を共有します。

## 確かめていないこと

- この文書は、09 の後の `docs/spec.md` を読まずに書いています。仕様の文と食い違うところがあれば、仕様か Grill の記録を正とします。
- 範囲の「見える」と「選べる」は、1 つの権限として扱っています。
- 次の点は、決定から導けると判断して書いたもので、問いとして答えをもらっていません。
  - Storage を通して、範囲外の人に内容が見えること（上の割り切り）
  - Vega が起動する Instance の資格情報を、Task を作った人か Routine を設定した人が選ぶこと
  - Workspace から外れた User が、`選んだ User` の並びからも外れること
- まだ聞いていないこと
  - シェルで始めた Task の、画面の Agent の欄の示し方
  - Instance を起動する画面と `vega instance run` での、Skill と Memory の指定のしかた。付け外しの操作の名前
  - 範囲 `選んだ User` の書き方
