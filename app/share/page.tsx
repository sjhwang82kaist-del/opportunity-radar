import type {Metadata} from 'next';
import Home from '../page';

// A stable new share URL lets chat clients fetch the current brand instead of an old unfurl.
export const metadata:Metadata={
 title:'공고 레이더 · Opportunity Radar',
 openGraph:{title:'공고 레이더',siteName:'공고 레이더 · Opportunity Radar',description:'연구지원·GPU·인턴·채용 공고와 관련 논문·담당 학생·지원 준비를 한곳에서.',type:'website',locale:'ko_KR',url:'https://kaist-lab-grant-radar.sungju.chatgpt.site/share'},
 twitter:{card:'summary',title:'공고 레이더',description:'연구지원·GPU·인턴·채용 기회와 지원 준비를 한곳에서.'},
};
export default function SharePage(){return <Home/>;}
