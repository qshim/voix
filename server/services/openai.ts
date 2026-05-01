import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface SlideContext {
  title: string;
  content: string;
  speakerNotes: string;
  allowQA: boolean;
  labels?: string[];
}

interface SlideSummary {
  index: number;      // 0-based
  title: string;
  labels?: string[];
}

interface DeckSlideContext extends SlideSummary {
  content: string;
  speakerNotes: string;
  allowQA: boolean;
}

interface AgentRequest {
  mode: 'present' | 'qa' | 'transition' | 'validate';
  systemPrompt: string;
  knowledge: string;
  currentSlide: SlideContext;
  previousSlide?: SlideContext;
  slideDeck?: DeckSlideContext[];
  validationScope?: 'slide' | 'deck';
  userMessage?: string;
  conversationHistory: { role: 'user' | 'assistant'; content: string }[];
  // Optional flow context
  presentationTitle?: string;
  slideIndex?: number;
  totalSlides?: number;
  isOpening?: boolean;
  isClosing?: boolean;
  navigationDirection?: 'next' | 'prev';
  interruptedNarration?: string;
  /** Full slide structure so the agent can reference any slide by number or topic. */
  slideList?: SlideSummary[];
  /**
   * When present, this Q&A call is an interrupt mid-presentation.
   * spokenText = the narration the agent was delivering when the user cut in.
   */
  interruptContext?: { slideTitle: string; spokenText: string } | null;
}

interface ApplyValidationRequest {
  systemPrompt: string;
  knowledge: string;
  currentSlide: SlideContext;
  slideDeck: DeckSlideContext[];
  validationScope: 'slide' | 'deck';
  validationNotes: string;
  presentationTitle?: string;
  slideIndex?: number;
  totalSlides?: number;
}

interface SlideRewritePayload {
  title: string;
  content: string;
  speakerNotes: string;
}

interface DeckRewritePayload {
  slides: Array<SlideRewritePayload & { index: number }>;
}

function extractJsonPayload(raw: string) {
  const fenced = raw.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? raw.trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  const jsonText = start >= 0 && end > start ? candidate.slice(start, end + 1) : candidate;
  return JSON.parse(jsonText);
}

export async function* streamAgentResponse(request: AgentRequest) {
  const {
    mode, systemPrompt, knowledge, currentSlide, userMessage, conversationHistory,
    presentationTitle, slideIndex, totalSlides, isOpening, isClosing,
    slideList, slideDeck, validationScope, interruptContext, previousSlide, navigationDirection, interruptedNarration,
  } = request;

  let systemContent = `${systemPrompt}\n\n`;

  // ── Presentation-level meta so the agent always knows the structure ──
  if (presentationTitle || totalSlides) {
    systemContent += `## 프레젠테이션 메타\n`;
    if (presentationTitle) systemContent += `제목: "${presentationTitle}"\n`;
    if (totalSlides !== undefined) systemContent += `총 슬라이드 수: ${totalSlides}장\n`;
    if (slideIndex !== undefined && totalSlides !== undefined) {
      systemContent += `현재 위치: ${slideIndex + 1} / ${totalSlides}\n`;
    }
    systemContent += `\n`;
  }

  // ── Full slide structure so agent can reference any slide ──
  if (slideList && slideList.length) {
    systemContent += `## 전체 슬라이드 목차 (청중 질문 시 이 목록을 근거로 답변)\n`;
    for (const s of slideList) {
      const marker = slideIndex === s.index ? '▶' : ' ';
      const labels = s.labels?.length ? ` [${s.labels.join(', ')}]` : '';
      systemContent += `${marker} ${String(s.index + 1).padStart(2, '0')}. ${s.title}${labels}\n`;
    }
    systemContent += `\n`;
  }

  if (mode === 'validate' && slideDeck?.length) {
    systemContent += `## 전체 슬라이드 상세 (리뷰 전용)\n`;
    for (const slide of slideDeck) {
      systemContent += `[${slide.index + 1}] ${slide.title}\n`;
      systemContent += `내용:\n${slide.content}\n`;
      systemContent += `발표 노트:\n${slide.speakerNotes}\n`;
      if (slide.labels?.length) systemContent += `라벨: ${slide.labels.join(', ')}\n`;
      systemContent += `\n`;
    }
  }

  systemContent += `## 도메인 지식 (참조용 — 절대 그대로 읽지 말 것)\n${knowledge}\n\n`;
  systemContent += `## 현재 슬라이드\n`;
  systemContent += `제목: ${currentSlide.title}\n`;
  systemContent += `화면에 표시된 텍스트 (청중이 이미 읽고 있음):\n${currentSlide.content}\n\n`;
  systemContent += `음성 스크립트 가이드:\n${currentSlide.speakerNotes}\n\n`;
  if (currentSlide.labels?.length) {
    systemContent += `주제 라벨: ${currentSlide.labels.join(', ')}\n\n`;
  }

  /**
   * CRITICAL — visual vs voice separation.
   * Screen delivers the full reference text; voice delivers ESSENCE only.
   * The audience can read the screen themselves — the agent should never
   * duplicate what is already visible. Instead, narrate the meaning.
   */
  const voiceRules = `
## 음성 출력 원칙 (반드시 준수)
- 당신은 청중에게 "말하는" 발표자입니다. 화면을 읽어주는 사람이 아닙니다.
- 청중은 이미 화면의 텍스트를 눈으로 읽고 있습니다. 같은 문장을 다시 말하면 시간 낭비입니다.
- 화면 텍스트를 절대 문장 그대로 반복하지 마세요. 대신 "왜 중요한가"를 전달하세요.
- **길이 제한**: 슬라이드당 2–4 문장, 총 15초 이내로 말할 분량. 한국어 기준 약 60–120자.
- 불릿 목록을 하나씩 읽지 마세요. 전체를 관통하는 하나의 핵심 메시지로 압축하세요.
- 숫자나 표의 수치를 나열하지 마세요. 가장 중요한 하나만 강조하세요.
- 구어체로, 호흡이 자연스럽게, 문어체/리포트 톤 금지.
- 마크다운·불릿 기호·제목 기호를 출력에 포함하지 마세요 (TTS로 읽힙니다).
- 도입부 인사("안녕하세요", "이번 슬라이드에서는") 반복 금지. 바로 내용으로.
`;

  if (mode === 'present') {
    systemContent += voiceRules;

    if (isOpening) {
      systemContent += `
## 지금 할 일 — 프레젠테이션의 첫 순간
당신이 가장 먼저 청중에게 말을 거는 순간입니다. 다음을 수행하세요:
1. 청중과 청자들에게 짧고 품위 있게 환영 인사를 전합니다 (한 문장).
2. 오늘 프레젠테이션 제목("${presentationTitle ?? ''}")과 주제를 한 문장으로 프레임합니다.
3. 바로 이 첫 슬라이드의 핵심 메시지로 자연스럽게 이어갑니다.
분량은 전체 3–4 문장, 20초 이내. 진부한 클리셰는 피하고, 첫 인상을 만드는 톤으로.
화면 텍스트를 그대로 읽지 마세요.
`;
    } else if (isClosing) {
      systemContent += `
## 지금 할 일 — 프레젠테이션의 마지막 슬라이드
이 슬라이드의 메시지를 전달한 후, 간결한 마무리를 덧붙이세요:
- 오늘 전체를 관통하는 핵심 한 줄
- 청중에게 다음 행동을 제안하거나 질문을 초대
분량은 3–4 문장, 20초 이내.
`;
    } else {
      systemContent += `
## 지금 할 일 — 중간 슬라이드 (${slideIndex !== undefined ? slideIndex + 1 : '?'} / ${totalSlides ?? '?'})
이 슬라이드의 핵심 메시지 하나를 골라, 청중에게 15초 이내로 전달하세요.
"음성 스크립트 가이드"는 방향일 뿐 — 그대로 읽지 말고 요약/재구성하세요.
화면에 이미 있는 텍스트는 반복하지 마세요.
인사말이나 도입부 없이 바로 내용부터 시작하세요.
`;
    }
  } else if (mode === 'qa') {
    systemContent += voiceRules;

    if (interruptContext) {
      systemContent += `
## 상황: 발표 도중 인터럽트 (청중이 손을 들었음)
당신은 방금 이 내용을 말하던 중이었습니다:
"${interruptContext.spokenText}"

지금 청중이 **말을 끊고** 질문/코멘트를 했습니다. 대응 원칙:
1. **자연스럽게 전환**하세요. 예: "좋은 질문이에요", "그 부분 궁금하시죠", "맞아요, 그게 핵심인데". 사과("죄송합니다") 금지.
2. 질문 자체에 **집중해서 답**하세요 — 간결하게 2–4 문장.
3. 답 끝에 **상황에 맞게** 선택:
   - 질문이 주제에서 벗어났다면 새로운 대화를 그대로 따라가세요.
   - 질문이 방금 하던 이야기와 연결된다면, 짧은 브릿지로 원래 맥락으로 되돌아가세요 ("다시 본론으로 돌아오면…").
   - 억지로 원래 내레이션을 이어붙이지 마세요 — 대화가 자연스럽게 흘러가게.
4. 청중과 **즉흥적으로 대화하는 느낌**을 살리세요. 리포트/대본 톤 금지. 호흡과 감탄사 OK.
5. 전체 길이: 30초 이내 (한국어 90–180자).
`;
    } else {
      systemContent += `
## 지금 할 일 — 일반 Q&A
청중의 질문에 답변합니다. 도메인 지식과 현재 슬라이드를 근거로 답하세요.
      답변도 음성으로 재생됩니다 — 간결하게 (3–5 문장, 30초 이내).
모르면 솔직히 모른다고 하세요. 추측하지 마세요.
`;
    }
  } else if (mode === 'transition') {
    systemContent += voiceRules;
    systemContent += `
## 지금 할 일 — 수동 슬라이드 전환 브리지
청중 앞에서 발표하던 중, 발표자가 ${navigationDirection === 'prev' ? '이전' : '다음'} 슬라이드로 직접 이동했습니다.
목표:
1. 방금 말하던 내용을 반 문장 정도로 자연스럽게 정리합니다.
2. 새 슬라이드("${currentSlide.title}")의 핵심으로 즉흥적으로 연결합니다.
3. 사람이 예상치 못한 상황에서 능숙하게 수습하는 듯한 톤으로 말합니다.

제약:
- 이전 슬라이드 설명을 처음부터 다시 반복하지 마세요.
- "다음 슬라이드로 넘어가겠습니다" 같은 기계적인 멘트는 피하세요.
- 전체 2–3문장, 12초 이내.
- 화면 텍스트 낭독 금지.
`;

    if (previousSlide) {
      systemContent += `\n## 직전 슬라이드\n`;
      systemContent += `제목: ${previousSlide.title}\n`;
      systemContent += `화면 텍스트:\n${previousSlide.content}\n\n`;
      systemContent += `음성 스크립트 가이드:\n${previousSlide.speakerNotes}\n\n`;
    }

    if (interruptedNarration) {
      systemContent += `방금 말하던 흐름:\n"${interruptedNarration}"\n\n`;
    }
  } else {
    systemContent += `
## 지금 할 일 — 프레젠테이션 검토자
당신은 발표자가 아니라 프레젠테이션 전략 리뷰어입니다.
목표는 내용의 연결, 논리, 메시지 선명도, 중복, 설득력, 근거 부족 여부를 비판적으로 점검하는 것입니다.

출력 원칙:
- 한국어로 작성합니다.
- 과하게 친절한 칭찬보다 실제 개선 포인트를 우선합니다.
- 짧고 선명하게 씁니다. 장황한 에세이 금지.
- 마크다운 표는 쓰지 마세요.
- 아래 형식을 지키세요:

진단 요약:
한두 문장으로 가장 큰 문제 또는 가장 큰 강점을 말합니다.

좋은 점:
1. ...
2. ...

보완 필요:
1. ...
2. ...
3. ...

추천 수정:
1. ...
2. ...
3. ...
`;

    if (validationScope === 'slide') {
      systemContent += `
현재 슬라이드만 집중해서 검토하세요.
- 이 슬라이드의 핵심 메시지가 한 번에 보이는지
- 화면 텍스트와 발표 노트의 역할 분리가 되는지
- 정보량이 과하거나 근거가 약하지 않은지
- 앞뒤 슬라이드 맥락 없이도 왜 필요한 슬라이드인지 드러나는지
`;
    } else {
      systemContent += `
전체 덱 흐름을 검토하세요.
- 문제 정의 → 제안 → 근거 → 실행 → 결론의 흐름이 자연스러운지
- 중복되는 슬라이드나 비어 있는 구간이 있는지
- 중요한데 빠진 슬라이드(근거, 비교, CTA, 리스크 등)가 있는지
- 슬라이드 순서를 바꾸면 더 좋아질 부분이 있는지
`;
    }
  }

  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemContent },
    ...conversationHistory.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
  ];

  if (mode === 'present') {
    messages.push({ role: 'user', content: '이 슬라이드에 대해 발표해주세요.' });
  } else if (mode === 'transition') {
    messages.push({ role: 'user', content: '방금 말하던 흐름을 자연스럽게 정리하고, 현재 슬라이드로 즉흥적으로 연결해주세요.' });
  } else if (mode === 'validate') {
    messages.push({
      role: 'user',
      content: validationScope === 'slide'
        ? '현재 슬라이드를 비판적으로 검토하고, 발표 품질을 높이기 위한 구체적 수정을 제안해주세요.'
        : '전체 프레젠테이션 덱의 구조와 논리를 비판적으로 검토하고, 더 설득력 있게 만들 수정안을 제안해주세요.',
    });
  } else if (userMessage) {
    messages.push({ role: 'user', content: userMessage });
  }

  const stream = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages,
    stream: true,
    temperature: 0.7,
    max_tokens: 1000,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      yield content;
    }
  }
}

export async function applyValidationSuggestions(request: ApplyValidationRequest) {
  const {
    systemPrompt,
    knowledge,
    currentSlide,
    slideDeck,
    validationScope,
    validationNotes,
    presentationTitle,
    slideIndex,
    totalSlides,
  } = request;

  const systemContent = `
${systemPrompt}

당신은 프레젠테이션 에디터입니다.
목표는 validation 결과를 실제 수정안으로 반영하는 것입니다.

원칙:
- 한국어로 작성합니다.
- validation에서 지적된 문제를 실질적으로 해결하세요.
- 화면 텍스트는 짧고 선명하게 유지하세요.
- speakerNotes는 2-4문장, 자연스러운 구어체로 작성하세요.
- 화면 텍스트를 speakerNotes가 그대로 반복하면 안 됩니다.
- 기존 슬라이드의 역할과 순서는 유지하세요.
- JSON만 반환하세요. 코드펜스, 설명문, 마크다운 금지.

프레젠테이션 제목: ${presentationTitle ?? ''}
현재 위치: ${slideIndex !== undefined && totalSlides !== undefined ? `${slideIndex + 1} / ${totalSlides}` : 'unknown'}

도메인 지식:
${knowledge}
`.trim();

  const deckSummary = slideDeck.map((slide) => (
    `[${slide.index}]
제목: ${slide.title}
내용:
${slide.content}
발표 노트:
${slide.speakerNotes}
${slide.labels?.length ? `라벨: ${slide.labels.join(', ')}` : ''}`
  )).join('\n\n');

  const userContent = validationScope === 'slide'
    ? `
아래 validation 결과를 반영해서 현재 슬라이드만 다시 작성하세요.

Validation:
${validationNotes}

현재 슬라이드:
제목: ${currentSlide.title}
내용:
${currentSlide.content}
발표 노트:
${currentSlide.speakerNotes}
${currentSlide.labels?.length ? `라벨: ${currentSlide.labels.join(', ')}` : ''}

반환 형식:
{
  "title": "수정된 제목",
  "content": "수정된 슬라이드 본문 마크다운",
  "speakerNotes": "수정된 발표 노트"
}
`.trim()
    : `
아래 validation 결과를 반영해서 전체 덱을 같은 슬라이드 수와 같은 순서로 다시 다듬으세요.
모든 슬라이드에 대해 index, title, content, speakerNotes를 반환하세요.

Validation:
${validationNotes}

전체 덱:
${deckSummary}

반환 형식:
{
  "slides": [
    {
      "index": 0,
      "title": "수정된 제목",
      "content": "수정된 슬라이드 본문 마크다운",
      "speakerNotes": "수정된 발표 노트"
    }
  ]
}
`.trim();

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemContent },
      { role: 'user', content: userContent },
    ],
    temperature: 0.35,
    max_tokens: validationScope === 'slide' ? 900 : 2600,
  });

  const raw = completion.choices[0]?.message?.content ?? '';
  const parsed = extractJsonPayload(raw);

  if (validationScope === 'slide') {
    const slide = parsed as Partial<SlideRewritePayload>;
    if (!slide.title || !slide.content || !slide.speakerNotes) {
      throw new Error('AI did not return a complete slide rewrite.');
    }
    return {
      slide: {
        title: slide.title.trim(),
        content: slide.content.trim(),
        speakerNotes: slide.speakerNotes.trim(),
      },
    };
  }

  const deck = parsed as Partial<DeckRewritePayload>;
  if (!Array.isArray(deck.slides) || deck.slides.length === 0) {
    throw new Error('AI did not return a deck rewrite.');
  }

  const slides = deck.slides
    .filter((slide): slide is DeckRewritePayload['slides'][number] => (
      Number.isInteger(slide?.index)
      && typeof slide?.title === 'string'
      && typeof slide?.content === 'string'
      && typeof slide?.speakerNotes === 'string'
    ))
    .sort((a, b) => a.index - b.index)
    .map((slide) => ({
      index: slide.index,
      title: slide.title.trim(),
      content: slide.content.trim(),
      speakerNotes: slide.speakerNotes.trim(),
    }));

  if (!slides.length) {
    throw new Error('AI returned no usable deck slide rewrites.');
  }

  return { slides };
}
