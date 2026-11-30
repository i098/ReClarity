<div dir="rtl">

# ReClarity: أدوات مضادة لـ BLA لصالح REA

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-4f46e5?style=flat-square)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) | [العربية](README.ar.md) | [中文](README.zh.md) | [Français](README.fr.md) | [Русский](README.ru.md) | [Español](README.es.md)

ReClarity مجموعة أدوات **مضادة لـ BLA**. يقوّي [BLA](https://github.com/qybaihe/bla) (Blind LLM Agents) البناءَ بشيفرة خادعة وفيضانات ذات حد ثابت ومنطق ظلّي يبدو نظيفًا، حتى يفشل وكيل الذكاء الاصطناعي للهندسة العكسية [REA](https://github.com/morluto/rea). ويجب أن يُبقي BLA سلوك البرنامج كما هو، لذا ينظّف ReClarity الشيفرة الخادعة من نسخة ويفحص النسخة بتشغيلها قبل أن يقرأها REA.

**للوكلاء:** اتبعوا [setup.md](setup.md) للحصول على خطوات الإعداد الدقيقة من جهاز نظيف.

## التثبيت

يحتاج إلى [Bun](https://bun.sh) و[REA](https://github.com/morluto/rea) في `PATH` (`npm install --global rea-agents`). شغّل الأمرين من جذر مشروعك:

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

يضع الأمر الثاني وسيطًا `rea` قبل REA الحقيقي في `PATH` ويغلّف مشغّلات MCP الخاصة بـ REA. لا يحتاج إلى وكيل ولا إلى خطّاف. إذا ذكر أن الوسيط ليس الأول في `PATH`، فأضف السطر الذي يطبعه إلى ملف تعريف الصدفة. وكلاء آخرون والخطّافات و`--check` و`--remove`: [docs/install.md](docs/install.md).

## التشغيل

```bash
rea analyze-javascript-application app.asar
```

استبدل `app.asar` ببنائك. يشغّل الوسيط REA الحقيقي مرة واحدة لهذا الأمر؛ وكل أمر `rea` آخر هو REA عادي. عندما يبلغ REA حدًّا، يذكر سطر `[reclarity]` واحد على stderr الحكم. بدون الوسيط، شغّل أمر `run.ts` اليدوي في [docs/usage.md](docs/usage.md#run).

## ما المتوقع

- **بناء نظيف:** يقرأ REA الأصل مرة واحدة. لا نسخة نظيفة (`clear`).
- **بناء حقيقي كبير:** يرفض REA، مثلًا عند ترويسة ASAR فوق حدّه. لا نسخة نظيفة، ويذكر سطر `[reclarity]` إعداد REA الذي يرفع الحد (`limited-real`).
- **بناء BLA:** ينظّف ReClarity نسخة ويشغّل الأصل والنسخة في صندوق رمل. يقرأ REA النسخة عندما فقدت بايتات أو مدخلات وتسلك سلوك الأصل (`hardened`).

الحكم الرابع `sealed` والجدول الكامل في [docs/usage.md](docs/usage.md#verdicts-of-runts).

## ReClarity وLASIK

![ReClarity وLASIK على BLA 3.6.1: من 5 بذور JS يعطي LASIK 0 نسخة صحيحة ويعطي ReClarity 5؛ ومن 3 ملفات إصدار يعطي LASIK 2 ويعطي ReClarity 3](docs/lasik-vs-reclarity.svg)

الجداول والطريقة والحدود: [docs/measured-comparison.md](docs/measured-comparison.md).

## إعادة الإنتاج

`bun docs/benchmark/bench-lasik.ts --bla 3.6.1=$(command -v bla) --lasik /tmp/tools/lasik/dist/cli.js --work /tmp/bench --out /tmp/bench.json`: إعداد الأدوات ووقت التشغيل في [docs/measured-comparison.md](docs/measured-comparison.md#reproduce).

## جنبًا إلى جنب: REA مع BLA، وREA مع BLA + ReClarity

https://github.com/user-attachments/assets/2e0db108-73c8-4d9e-ab13-d5953bb93be3

## البدء عند تشغيل REA: الوسيط `rea` يحكم على النتيجة

https://github.com/user-attachments/assets/903bf115-3d72-4181-9e47-de52aae9f505

يُظهر الفيديو مسار الخطّاف السابق؛ المسار الحالي هو الوسيط `rea` ([docs/install.md](docs/install.md#start-when-rea-runs-no-hook)).

```mermaid
flowchart TD
    A["Agent runs rea"] --> B["The shim runs the real REA once, on the original"]
    B --> C{"Key 1: does the REA record show a limit?"}
    C -->|no| D["clear: REA reads the original"]
    C -->|yes| E["Key 2: clean a copy, then run the original and the copy in a sandbox"]
    E -->|"key 2 cannot be proven here"| G["limited-real: REA reads the original"]
    E --> F{"Did the copy lose bytes or entries, and behave like the original?"}
    F -->|no| G
    F -->|"no, on a sealed build"| H["sealed: the build checks its own bytes, so REA does not run again"]
    F -->|yes| I["hardened: REA reads the clean copy"]
    I --> J["The shim runs REA again, on the clean copy"]
```

## خطّافات اختيارية

تُوقف خطّافات `setup-clarity` وكيلًا يطيع نصًّا داخل الهدف. ولا تبدأ ReClarity: [docs/install.md](docs/install.md#optional-hooks-setup-clarity).

## إزالة تعمية BLA: ما الذي يفعله

- **يفحص** البناء بحثًا عن أشكال فخاخ BLA ويعطي درجة من 0 إلى 100. لا تحدد الدرجة ما يقرأه REA.
- **ينظّف نسخة** من البناء؛ ولا يتغير الأصل أبدًا.
- **يتحقق بالتشغيل** في صندوق رمل bwrap مع قياس التغطية. الشيفرة التي لا تعمل أبدًا لا تثبت شيئًا.
- **يحكم على كل نتيجة من REA** بحقيقتين. المفتاح 1: بلغ REA حدًّا. المفتاح 2: فقدت نسخة نظيفة بايتات أو مدخلات لكنها تسلك سلوك الأصل.
- **يحرس الميزانية** بسقوف للرموز والوقت. يعمل REA مرة واحدة على الأصل، ومرة أخرى فقط عند حكم `hardened` على النسخة النظيفة.
- **يعامل نص الهدف كبيانات**: نص الطُّعم يُعدّ اكتشافًا.

## الوثائق

- [الاستخدام](docs/usage.md): المتطلبات وكل الأوامر والأحكام والمهارات ومتى تستدعي تشغيلات REA المهارة.
- [التقنيات](docs/techniques.md): كل فخ من BLA وجوابه.
- [الإثبات](docs/proof.md): تشغيلات A/B/C على عيّنة مقوّاة بـ BLA 3.1.0، وجدول تغطية تقنيات BLA 3.2.2.
- [المقارنة المقيسة](docs/measured-comparison.md): REA العادي وLASIK وReClarity.
- [المخاطر](docs/risks.md): ما يرفضه ReClarity ولماذا.
- [البنية](docs/architecture.md): التدفق والأدوات.
- [Auto-trigger](docs/auto-trigger.md): الفحص الحي (2026-11-25) للخطّاف الذي أعطى أمر `run.ts`.
- [التثبيت والتشغيل](docs/install.md)، [تسجيل شامل من البداية إلى النهاية](docs/e2e-recording.md).

## المساهمة

راجع [CONTRIBUTING.md](CONTRIBUTING.md). أبلغ عن ثغرة كما في [SECURITY.md](SECURITY.md). التغييرات مدرجة في [CHANGELOG.md](CHANGELOG.md).

## الرخصة

[MIT](LICENSE)

</div>
