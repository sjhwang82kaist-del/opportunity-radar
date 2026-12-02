export const profile = {
  name: "KAIST MLAI · 황성주 교수 연구실",
  institution: "KAIST", country: "KR", principal_investigator: "Sung Ju Hwang",
  updated_at: "2026-12-02", evidence: [
    {url:"https://pure.kaist.ac.kr/en/persons/sung-ju-hwang/",label:"KAIST 연구자 프로필 및 연구 관심사"},
    {url:"https://www.mlai-kaist.com/publication",label:"MLAI 연구실 공개 논문 목록"}
  ],
  topics: [
    {id:"agents",label:"자기진화 AI · 연구/코딩 에이전트",keywords:["agent","agentic","self-evolving","self-training","code generation","coding","에이전트","자기진화","자동 연구"],weight:24,proposal:"검증 가능한 장기 작업을 수행하는 자기진화 연구·코딩 에이전트",basis:"공개 연구방향: Self-Evolving AI; 최근 에이전트 메모리·코딩·연구 자동화 논문"},
    {id:"foundation",label:"생성 AI · LLM · 멀티모달",keywords:["llm","language model","foundation","generative","multimodal","multi-modal","생성","언어모델","파운데이션","멀티모달"],weight:23,proposal:"다중 모달리티와 지식 검색을 결합한 신뢰성 있는 파운데이션 모델",basis:"공개 연구방향: Generative AIs and LLMs; 멀티모달 추론·RAG"},
    {id:"efficient",label:"효율적 AI · 온디바이스 · 분산 추론",keywords:["gpu","tpu","hpc","cloud computing","efficient","efficiency","inference","on-device","edge","compression","quantization","distillation","moe","sparse","distributed","datacenter","data center","효율","추론","온디바이스","경량","데이터센터","저전력","분산"],weight:23,proposal:"희소 모델·분산 실행·정확한 speculative decoding을 결합한 효율적 AI 추론",basis:"공개 연구방향과 논문: 압축·증류·온디바이스·효율적 추론. 구체 성능은 개별 실험 검증 필요"},
    {id:"science",label:"AI for Science · 분자·소재·단백질",keywords:["science","scientific","molecule","molecular","drug","material","protein","biology","biomedical","분자","신약","소재","단백질","과학"],weight:24,proposal:"합성 가능성과 불확실성을 함께 다루는 분자·소재 생성 모델",basis:"공개 연구방향: AI for scientific discovery; 분자 생성 및 단백질 표현학습"},
    {id:"safe",label:"안전성 · 강건성 · 불확실성",keywords:["safe","safety","secure","security","robust","trustworthy","uncertainty","alignment","responsible","안전","보안","신뢰","강건","불확실"],weight:21,proposal:"분포 변화와 공격 환경에서 검증 가능한 안전한 생성 AI 및 에이전트",basis:"공개 연구방향: Safe and secure learning; 안전성 평가·정렬"},
    {id:"adaptation",label:"메타·전이·지속·연합 학습",keywords:["meta-learning","few-shot","transfer","continual","federated","adaptation","personalization","메타학습","전이","지속학습","연합","적응"],weight:19,proposal:"데이터·도메인 변화에 적응하는 지속·전이 학습",basis:"기존 연구 이력 및 공개 온디바이스·지속·연합 학습 연구방향"}
  ],
  limitations: "연구 적합도는 설명 가능한 키워드·주제 기반 우선순위이며 선정 가능성이나 지원 자격의 확정이 아닙니다. 미공개 성능·특허·실험 결과는 대외 제안서 근거로 사용하지 않습니다."
};

export function rankOpportunity(o: any) {
  const text = [o.title,o.summary,(o.topics||[]).join(" "),o.category].join(" ").toLowerCase();
  const matches = profile.topics.filter(t=>t.keywords.some(k=>text.includes(k.toLowerCase())));
  const genericAI = /인공지능|\bai\b|machine learning|기초연구|핵심연구|ict|정보통신/i.test(text);
  const base = matches.length ? 47 : genericAI ? 58 : 28;
  const score = Math.min(98, base + matches.reduce((s,t)=>s+t.weight,0));
  return {...o,relevance_score:score,match_reasons:matches.length?matches.map(t=>`${t.label}: ${t.basis}`):[genericAI?"AI·기초연구를 포함하는 넓은 공모: 세부 RFP와 연구주제 매칭 필요":"명시적인 연구주제 접점 미확인: 원문 추가 검토 필요"], matched_topics: matches.map(t=>t.id)};
}
