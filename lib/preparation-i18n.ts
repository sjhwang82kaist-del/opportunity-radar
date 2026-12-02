// Add display translations without changing source text, evidence, or consent values.
const oracleSections: Record<string, { title: string; requirements: string; title_en: string; requirements_en: string }> = {
  '01': {title:'01 신청자·기관',requirements:'성명·직함·기관·이메일·주소·세무번호(선택)·전화·재직기간·직무',title_en:'01 Applicant and institution',requirements_en:'Name, title, institution, email, address, tax ID (optional), telephone, length of employment, and role.'},
  '02': {title:'02 개인정보·약관',requirements:'국가별 약관·개인정보·연락 동의 선택',title_en:'02 Privacy and terms',requirements_en:'Country-specific terms, privacy choices, and consent to be contacted.'},
  '03': {title:'03 실제 연구책임자',requirements:'본인/타인; 타인이면 성명·직함·기관·이메일·전화·재직기간·직무',title_en:'03 Principal investigator',requirements_en:'Indicate whether you or someone else is the principal investigator. For another person, provide their name, title, institution, email, telephone, length of employment, and role.'},
  '04': {title:'04 공동연구 기관',requirements:'유무와 기관 정보',title_en:'04 Collaborating institutions',requirements_en:'Indicate whether other institutions are involved and provide their details.'},
  '05': {title:'05 기존 OCI·구매 관계',requirements:'계정·직간접 구매·고객번호·협력사',title_en:'05 Existing OCI and purchasing relationships',requirements_en:'Account, direct or indirect purchases, customer number, and partners.'},
  '06': {title:'06 기존 Oracle 접점',requirements:'접점 유무·담당자',title_en:'06 Existing Oracle contacts',requirements_en:'Indicate whether there is an existing Oracle contact and identify the contact person.'},
  '07': {title:'07 기관 고객 여부',requirements:'Oracle 고객 여부',title_en:'07 Institution’s customer status',requirements_en:'Indicate whether the institution is an Oracle customer.'},
  '08': {title:'08 인지 경로',requirements:'선택·추가 설명',title_en:'08 How you learned about the program',requirements_en:'Select an option and provide additional details.'},
  '09': {title:'09 기술 담당자',requirements:'tenancy 관리자 성명·직함·기관 이메일',title_en:'09 Technical contact',requirements_en:'Tenancy administrator’s name, title, and institutional email address.'},
  '10': {title:'10 기관 내부 승인',requirements:'기관 인지·지원 여부와 모든 필요 승인 확보 여부',title_en:'10 Institutional approval',requirements_en:'Indicate whether the institution is aware of and supports the project and whether all necessary approvals have been obtained.'},
  '11': {title:'11 계약 서명권자',requirements:'기관을 대리할 성명·직함·이메일',title_en:'11 Authorized institutional signatory',requirements_en:'Name, title, and email address of the person authorized to sign on behalf of the institution.'},
  '12': {title:'12 연구 기본정보',requirements:'과제명·개월수·개요·공공적 의미·목표',title_en:'12 Research overview',requirements_en:'Project title, duration in months, overview, public significance, and objectives.'},
  '13': {title:'13 마일스톤',requirements:'1번 필수; 최대10개 요약·완료예정일·설명',title_en:'13 Milestones',requirements_en:'Milestone 1 is required. Provide a summary, expected completion date, and description for up to 10 milestones.'},
  '14': {title:'14 OCI 지원 필요성',requirements:'크레딧이 연구를 진전시키는 방식',title_en:'14 Need for OCI support',requirements_en:'Explain how the credits would advance the research.'},
  '15': {title:'15 공개 산출물',requirements:'공개 데이터베이스/도구 유무·설명',title_en:'15 Public research outputs',requirements_en:'Indicate whether there is a public database or tool and describe it.'},
  '16': {title:'16 연구분야',requirements:'분야 선택·필요시 구체화',title_en:'16 Research field',requirements_en:'Select the research field and provide further details if needed.'},
  '17': {title:'17 연산자원',requirements:'AI·분석·CPU·DB·GPU·네트워크·HPC·스토리지·상담·기타 선택',title_en:'17 Computing resources',requirements_en:'Select AI, analytics, CPU, database, GPU, networking, HPC, storage, consultation, or other resources.'},
  '18': {title:'18 이전 필요성',requirements:'OCI로 이전할 클라우드/DB 유무',title_en:'18 Migration needs',requirements_en:'Indicate whether any cloud workloads or databases would be migrated to OCI.'},
  '19': {title:'19 사용 경험',requirements:'기존 클라우드/온프레미스·기타',title_en:'19 Previous experience',requirements_en:'Describe existing cloud or on-premises experience and any other relevant experience.'},
  '20': {title:'20 기술 지원',requirements:'전환·도구·적재·운영 지원 수요',title_en:'20 Technical support',requirements_en:'Specify support needs for migration, tools, data loading, and operations.'},
  '21': {title:'21 데이터 보호',requirements:'개인정보·지역제한·독점정보 등 해당 조건',title_en:'21 Data protection',requirements_en:'Identify applicable conditions involving personal data, geographic restrictions, proprietary information, or similar requirements.'},
  '22': {title:'22 성능 데이터 공유',requirements:'Oracle에 벤치마크 공유 의향',title_en:'22 Sharing performance data',requirements_en:'Indicate willingness to share benchmark results with Oracle.'},
  '23': {title:'23 기관 거래',requirements:'진행중 판매·구매 RFP 인지 여부',title_en:'23 Institutional transactions',requirements_en:'Indicate awareness of any ongoing sales or procurement requests for proposals (RFPs).'},
  '24': {title:'24 외부 연구비',requirements:'지원 여부·주요 지원금/현물(예:25K이상)',title_en:'24 External research funding',requirements_en:'Indicate whether there is external support and identify significant grants or in-kind contributions, such as those of 25K or more.'},
  '25': {title:'25 구매 연계 크레딧',requirements:'Oracle 구매 대가의 무료 크레딧 제안 여부',title_en:'25 Purchase-related credits',requirements_en:'Indicate whether free credits have been offered in exchange for an Oracle purchase.'},
  '26': {title:'26 논문 계획',requirements:'논문 여부·예상 편수·저널',title_en:'26 Publication plans',requirements_en:'Indicate whether publications are planned, the expected number of papers, and the intended journals.'},
  '27': {title:'27 홍보·참조 활동',requirements:'동의 활동 또는 미참여 선택',title_en:'27 Publicity and reference activities',requirements_en:'Select the activities you agree to participate in, or select non-participation.'}
};

const noteTranslations: Record<string, string> = {
  '현행 공개 웹폼 문항 순서·제한의 한국어 요약. 고정 페이지 제한은 표시되지 않았다. 공식 예시 PDF의 6쪽은 예시 분량이며 제출 제한이 아니다. 예시 PDF는 4개 이상 마일스톤을 안내하지만 현행 웹폼은 1번을 필수 표시한다. 접수 마감이 게시되지 않은 활성 신청 경로이므로 rolling으로 분류하되 영구접수 보장은 아니다. 기관 승인·서명권·약관·개인정보·홍보 동의를 미리 체크하지 않는다.':
    'This is a Korean summary of the question order and limits in the current public web form. No fixed page limit is displayed. The six-page official sample PDF illustrates an example and does not set a submission limit. The sample PDF calls for at least four milestones, while the current web form marks milestone 1 as required. The active application route is classified as rolling because no closing date is posted; this does not guarantee permanent availability. Institutional approval, signing authority, terms, privacy choices, and publicity consent must not be preselected.',
  '공식 Apply 링크는 공개 fetch에서 본문 0줄의 동적 페이지. 공식 절차는 AMD 계정 생성→AUP 등록·승인→보안 회원포털 제안이다. 실제 문항·글자/쪽수 제한은 확인하지 못했으므로 임의 제안서 구조를 공식 서식으로 표시하지 않는다. 공개 안내는 분기별 node-hour 심사 및 최대1년 접근만 검증됐다.':
    'The official Apply link is a dynamic page with no body text exposed to the public fetch. The official process is to create an AMD account, register for and obtain AUP approval, then submit a proposal through the secure member portal. The actual questions and character or page limits have not been verified, so a custom proposal outline is not presented as an official form. The public guidance verified here covers quarterly node-hour review and access for up to one year only.',
  '공식 공고에서 1차 간결한 Concept Proposal→선정팀 Full Proposal의 두 단계만 확인. 실제 공개 템플릿·질문·페이지/글자 제한은 확보하지 못했다. 따라서 단계 설명을 검증된 서식으로 간주하지 않는다. 사용자 Chrome·개인 신청 폼은 접근하지 않았다.':
    'The official announcement confirms two stages: an initial concise Concept Proposal, followed by a Full Proposal for selected teams. The actual public template, questions, and page or character limits have not been obtained. The stage description is therefore not treated as a verified submission form. The user’s Chrome browser and personal application form were not accessed.',
  '공식 제안서 양식과 문항 확인 대기':'Awaiting verification of the official proposal form and questions.',
  '공식 양식의 문항·페이지·첨부 요건을 에이전트가 확인해야 합니다. 일반 기획서를 제출 양식 완료로 간주하지 않습니다.':
    'The agent needs to verify the official form’s questions, page limits, and attachment requirements. A general planning draft is not treated as a completed submission form.'
};

function oracleFormat(format: any): boolean {
  if (format?.status !== 'verified' || typeof format?.source_url !== 'string') return false;
  try {
    const url = new URL(format.source_url);
    return url.protocol === 'https:' && url.hostname === 'go.oracle.com' && url.pathname.replace(/\/$/, '') === '/research-project-award';
  } catch { return false; }
}

function countItems(value: any): number { return Array.isArray(value) ? value.length : 0; }

function collectedCount(materials: any): number {
  if (Array.isArray(materials)) return materials.filter((m: any) => m?.status === 'collected').length;
  return typeof materials?.collected === 'number' && Number.isFinite(materials.collected) ? Math.max(0, Math.floor(materials.collected)) : 0;
}

function materialSummary(material: any): string {
  if (material?.summary_en) return material.summary_en;
  if (material?.status === 'collected') return 'Document collected; review the original file.';
  if (material?.status === 'blocked') return 'The material URL is not permitted.';
  if (material?.status === 'link_only') {
    return /4\s*MB/i.test(String(material.summary || ''))
      ? 'The file exceeds the 4 MB collection limit; download it from the official link.'
      : 'Download and review the document using the official link.';
  }
  if (material?.status === 'fetch_failed') {
    return /HTML|공식 서버 응답|상태 코드|오류 페이지|error page/i.test(String(material.summary || ''))
      ? 'The official server returned an error or an HTML page instead of the document.'
      : 'The material could not be collected. Check the official link for access restrictions, server errors, or a delayed response.';
  }
  return 'Official material link found; collection and review are pending.';
}

/** English display fields only. The original evidence and all approval/consent choices remain intact. */
export function localizePreparation(prep: any): any {
  if (!prep || typeof prep !== 'object') return prep;
  const collected = collectedCount(prep.materials);
  const papers = countItems(prep.related_papers);
  const students = countItems(prep.student_candidates);
  const formatVerified = prep.format?.status === 'verified';
  const statusText: Record<string, string> = {
    collecting: 'Material collection is in progress.',
    materials_ready: 'Materials are ready for review.',
    needs_format: 'The official submission format still needs review.',
    draft_ready: 'A proposal draft is ready for review.',
    failed: 'Preparation failed; review the original error details.'
  };
  const formatText = formatVerified
    ? 'The official form is verified; review the draft against its questions and limits.'
    : 'The official form and its requirements still need verification.';
  const summary_en = prep.summary_en || `${statusText[prep.status] || 'Preparation is awaiting review.'} ${collected} official material${collected === 1 ? '' : 's'} collected; ${papers} related lab paper${papers === 1 ? '' : 's'}; ${students} student candidate${students === 1 ? '' : 's'}. ${formatText}${prep.agent_queue ? ' The daily agent will continue format review and proposal preparation.' : ''}`;
  let format = prep.format;
  if (format && typeof format === 'object') {
    const isOracle = oracleFormat(format);
    const notes = typeof format.notes === 'string' ? format.notes : '';
    format = {
      ...format,
      ...(notes ? {notes_en: format.notes_en || noteTranslations[notes] || (/[가-힣]/.test(notes) ? 'Additional format notes are available in Korean. Review the original notes and official source.' : notes)} : {}),
      ...(Array.isArray(format.sections) ? {sections: format.sections.map((section: any) => {
        if (!isOracle || !section || typeof section !== 'object' || Array.isArray(section)) return section;
        const translation = oracleSections[String(section.title || '').slice(0, 2)];
        // Match the actual verified Korean question, rather than translating by position alone.
        if (!translation || section.title !== translation.title || (section.requirements || section.requirement) !== translation.requirements) return section;
        return {...section, title_en: section.title_en || translation.title_en, requirements_en: section.requirements_en || translation.requirements_en};
      })} : {})
    };
  }
  return {
    ...prep,
    summary_en,
    ...(Array.isArray(prep.materials) ? {materials: prep.materials.map((material: any) => material && typeof material === 'object' ? {...material, summary_en: materialSummary(material)} : material)} : {}),
    ...(format ? {format} : {})
  };
}

export function localizeAssignment(assignment: any): any {
  if (!assignment || typeof assignment !== 'object' || assignment.note_en) return assignment;
  const automated = assignment.assigned_by === 'research_match_agent';
  return {
    ...assignment,
    note_en: automated
      ? 'Initial preparation allocation based on verified coauthored papers and overlapping research areas. Availability, participation, and eligibility require confirmation.'
      : 'Internal note is available in Korean. Confirm availability and participation before proceeding.'
  };
}
