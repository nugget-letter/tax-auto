// 솔라피 대량 발송 엑셀의 열 정의. 알림톡 템플릿이 바뀌면 여기만 고치면 된다.
// 순서가 곧 엑셀 열 순서이고, header가 1행 머리글이다. phone 열은 텍스트 서식으로 써서
// 엑셀이 앞자리 0을 지우지 않게 한다(지금 쓰는 콘텐츠 양식과 같다).

export type SolapiColumn<Row> = {
  header: string;
  value: (row: Row) => string;
  width: number;
  text?: boolean;
};

export type ContentRow = {
  phone: string;
  ceoName: string;
  accountantName: string; // 세무사 개인 이름
  officeName: string;
  contentTitle: string;
  contentPath: string; // c/slug
};

export const CONTENT_COLUMNS: SolapiColumn<ContentRow>[] = [
  { header: "전화번호", value: (r) => r.phone, width: 16, text: true },
  { header: "대표자명", value: (r) => r.ceoName, width: 10 },
  { header: "세무사명", value: (r) => r.accountantName, width: 10 },
  { header: "세무사무소명", value: (r) => r.officeName, width: 14 },
  { header: "콘텐츠제목", value: (r) => r.contentTitle, width: 38 },
  { header: "콘텐츠링크", value: (r) => r.contentPath, width: 14 },
];

export type NapbuRow = {
  phone: string;
  companyName: string;
  ceoName: string;
  officeName: string; // 납부서 템플릿의 세무사명은 사무소명 전체
  monthLabel: string; // "11월"
  dueLabel: string; // "12월 10일"
  officePhone: string;
  link: string; // https:// 를 뺀 주소
};

export const NAPBU_COLUMNS: SolapiColumn<NapbuRow>[] = [
  { header: "전화번호", value: (r) => r.phone, width: 16, text: true },
  { header: "회사명", value: (r) => r.companyName, width: 20 },
  { header: "대표자명", value: (r) => r.ceoName, width: 10 },
  { header: "세무사명", value: (r) => r.officeName, width: 14 },
  { header: "지급월", value: (r) => r.monthLabel, width: 8 },
  { header: "기한", value: (r) => r.dueLabel, width: 10 },
  { header: "직통번호", value: (r) => r.officePhone, width: 16, text: true },
  { header: "납부서링크", value: (r) => r.link, width: 50 },
];
