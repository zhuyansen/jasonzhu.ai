/**
 * 服务卡片的亮点那句，显示前去掉「满意度 95%+」：没有问卷依据，Jason 2026-12-23 定了删。
 * 不直接改字典：字典会打进每个页面的 RSC 数据，改一个字 26 个冻结页全变。2027-01-02 解冻后改字典、删掉这个文件。
 */
export function serviceHighlight(text: string): string {
  return text.replace(/(?:，学员满意度|, )95%\+(?: satisfaction rate)?/, "");
}
