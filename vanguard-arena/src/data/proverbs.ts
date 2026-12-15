/* Myanmar proverbs (စကားပုံ) for the Proverb Quiz.
   Each entry: proverb, its correct meaning (MY/EN) and an explanation (MY/EN).
   Wrong options are drawn from other proverbs' meanings at runtime. */
export interface ProverbItem {
  id: string;
  proverbMy: string;
  proverbEn: string;
  meaningMy: string;
  meaningEn: string;
  explanationMy: string;
  explanationEn: string;
}

type Raw = [string, string, string, string, string, string];

const RAW: Raw[] = [
  ['ဆင်ကန်းတောတိုး', 'A blind elephant crashes through the forest', 'မစဉ်းစားဘဲ ရမ်းသန်းလုပ်ဆောင်ခြင်း', 'Acting recklessly without thinking', 'မျက်စိကန်းသော ဆင်သည် တောထဲသို့ ရမ်းတိုးဝင်သကဲ့သို့ အကျိုးအပြစ်ကို မဆင်ခြင်ဘဲ လုပ်မိခြင်းကို ဆိုလိုသည်။', 'Like a blind elephant charging into the forest, it means acting without weighing the consequences.'],
  ['ကျွဲပါးစောင်းတီး', 'Playing a harp to a buffalo', 'နားမလည်သူကို ပြောပြသော်လည်း အကျိုးမရှိခြင်း', 'Explaining to someone who cannot understand is wasted effort', 'ကျွဲသည် စောင်းသံကို မခံစားတတ်သကဲ့သို့ နားမဝင်သူကို ဆုံးမပြောဆိုခြင်းမှာ အချည်းနှီးဖြစ်သည်။', 'A buffalo cannot appreciate harp music, so teaching someone who will not listen is futile.'],
  ['ရေမြင့်ကြာမြင့်', 'As the water rises, the lotus rises', 'အခြေအနေကောင်းလာလျှင် မိမိလည်း တိုးတက်လာခြင်း', 'When conditions improve, you rise with them', 'ရေမျက်နှာပြင် မြင့်လာသည်နှင့်အမျှ ကြာပွင့်လည်း မြင့်လာသကဲ့သို့ ပတ်ဝန်းကျင်ကောင်းလျှင် လူလည်း တိုးတက်သည်။', 'The lotus floats higher as water rises; a good environment lifts a person too.'],
  ['တံငါနားနီး တံငါ၊ မုဆိုးနားနီး မုဆိုး', 'Near a fisherman you become a fisherman; near a hunter, a hunter', 'ပတ်ဝန်းကျင်နှင့် အပေါင်းအသင်း၏ လွှမ်းမိုးမှုခံရခြင်း', 'We are shaped by the company we keep', 'နီးစပ်ရာ လူတို့၏ အကျင့်စရိုက်များ ကူးစက်တတ်သောကြောင့် မိတ်ဆွေကောင်းကို ရွေးချယ်ရမည်။', 'Habits rub off from those around us, so choose good companions.'],
  ['စိတ်မြန်လက်မြန်', 'Quick mind, quick hand', 'စဉ်းစားပြီးလျှင် ချက်ချင်း လုပ်ဆောင်တတ်ခြင်း', 'Deciding and acting swiftly', 'ဆုံးဖြတ်ချက်မြန်ပြီး လုပ်ဆောင်ချက်လည်း မြန်ဆန်သူကို ချီးကျူးသော စကားဖြစ်သည်။', 'Praise for someone who decides and acts without delay.'],
  ['အချိန်နှင့် ဒီရေသည် လူကို မစောင့်', 'Time and tide wait for no one', 'အချိန်သည် မည်သူ့ကိုမျှ စောင့်မနေသောကြောင့် အခွင့်အရေးကို အသုံးချရမည်', 'Time waits for nobody, so seize the opportunity', 'ဒီရေတက်ချိန်ကို လွတ်သွားလျှင် ပြန်မရသကဲ့သို့ အချိန်ကောင်းကို လက်လွတ်မခံရပါ။', 'Miss the tide and it is gone; never waste a good moment.'],
  ['ပညာရှိသတိဖြစ်ခဲ', 'Even the wise can be careless', 'ပညာရှိသူပင် တစ်ခါတစ်ရံ သတိလွတ်တတ်ခြင်း', 'Even wise people sometimes make mistakes', 'မည်မျှပင် ပညာရှိစေကာမူ သတိလက်လွတ်ဖြစ်နိုင်သောကြောင့် အမြဲသတိထားရမည်။', 'No matter how wise, anyone can slip, so stay alert.'],
  ['မစားရက်သူ ဝမ်းနည်းပူဆွေး', 'The one who cannot eat grieves', 'မိမိမရရှိသော အရာအတွက် စိတ်မကောင်းဖြစ်ခြင်း', 'Feeling sorry over what one cannot have', 'သူတစ်ပါးရရှိသည်ကို မြင်ပြီး မိမိမရသဖြင့် ဝမ်းနည်းခြင်းကို ဆိုလိုသည်။', 'Sorrow at seeing others enjoy what you cannot.'],
  ['လက်ပံပင်ဆက် ရက်ကန်းစင်', 'Like a loom tied to a silk-cotton tree', 'မတည်ငြိမ်သော အခြေအနေတွင် မှီခိုနေရခြင်း', 'Depending on something unstable', 'လက်ပံပင်သည် အကိုင်းကျိုးလွယ်သကဲ့သို့ မခိုင်မာသောအရာကို အားကိုးလျှင် အန္တရာယ်ရှိသည်။', 'A brittle tree makes a poor support; do not rely on what is unstable.'],
  ['ကြက်မွေးတောင်ပံ ကျီးကန်းနား', 'A chicken feather by a crow’s ear', 'အရည်အချင်းမရှိသူက အရည်အချင်းရှိသူနား ကပ်နေခြင်း', 'An untalented person staying close to a talented one', 'ကျီးကန်းနားရှိ ကြက်မွေးကဲ့သို့ ကိုယ်ပိုင်အရည်အချင်းမရှိဘဲ သူတစ်ပါးအရိပ်ခိုနေခြင်းဖြစ်သည်။', 'Living in another’s shadow without one’s own ability.'],
  ['အိုးမည်းသုတ်၍ ခွေးလွှတ်ခြင်း', 'Blackening the pot and letting the dog loose', 'အရှက်ရအောင် လုပ်ပြီးမှ လွှတ်ပေးခြင်း', 'Humiliating someone before letting them go', 'အိုးမည်းဖြင့် မျက်နှာသုတ်ပြီး လွှတ်လိုက်သကဲ့သို့ အရှက်ခွဲခြင်းကို ဆိုလိုသည်။', 'To shame someone publicly before releasing them.'],
  ['စကားနောက်တရားပါ', 'The law follows the words', 'ပြောလိုက်သော စကားအတွက် တာဝန်ယူရခြင်း', 'You are responsible for what you say', 'စကားတစ်ခွန်းကြောင့် တရားရင်ဆိုင်ရနိုင်သောကြောင့် စကားကို ဆင်ခြင်ပြောရမည်။', 'Words can bring legal trouble, so speak carefully.'],
  ['မိုးရွာတုန်း ရေခံ', 'Collect water while it rains', 'အခွင့်အရေးရှိတုန်း အသုံးချရမည်', 'Make use of an opportunity while it lasts', 'မိုးရွာနေတုန်း ရေခံထားမှ နောက်အတွက် သုံးရသကဲ့သို့ အခွင့်ကောင်းကို လက်မလွတ်ရပါ။', 'Store rainwater while it falls; grasp chances while they exist.'],
  ['ဆရာမပြ နည်းမကျ', 'Without a teacher’s guidance, the method is wrong', 'ဆရာသမား၏ လမ်းညွှန်မှုမရှိလျှင် မှန်ကန်စွာ မလုပ်နိုင်ခြင်း', 'Without a teacher, you cannot learn the right way', 'နည်းစနစ်မှန်ကန်ရန် အတွေ့အကြုံရှိသူ၏ သင်ပြမှုလိုအပ်သည်။', 'Correct technique needs guidance from someone experienced.'],
  ['တစ်ပင်လဲ တစ်ပင်ထူ', 'One tree falls, another rises', 'တစ်ခုပျက်လျှင် နောက်တစ်ခု အစားထိုးပေါ်လာခြင်း', 'When one thing falls, another takes its place', 'သစ်ပင်တစ်ပင်လဲလျှင် နောက်တစ်ပင်ပေါက်သကဲ့သို့ အစားထိုးမှု အမြဲရှိသည်။', 'Life replaces what is lost, like new trees after fallen ones.'],
  ['ကိုယ့်အားကိုယ်ကိုး', 'Rely on your own strength', 'မိမိကိုယ်ကိုသာ အားကိုးရမည်', 'Depend on yourself', 'သူတစ်ပါးကို မှီခိုခြင်းထက် မိမိစွမ်းအားဖြင့် ရပ်တည်ခြင်းက အကောင်းဆုံးဖြစ်သည်။', 'Standing on your own ability is better than depending on others.'],
  ['ဝါးလုံးခေါင်းထဲ လသာခြင်း', 'Moonlight inside a bamboo tube', 'အမြင်ကျဉ်းမြောင်းပြီး မိမိပတ်ဝန်းကျင်ကိုသာ အကောင်းဆုံးထင်ခြင်း', 'A narrow view, thinking one’s small world is the whole world', 'ဝါးလုံးခေါင်းထဲမှ မြင်ရသော လသည် သေးငယ်သကဲ့သို့ အတွေ့အကြုံနည်းသူ၏ အမြင်မှာ ကျဉ်းမြောင်းသည်။', 'The moon seen through a bamboo tube looks small; inexperience narrows vision.'],
  ['မြွေမသေ တုတ်မကျိုး', 'The snake does not die and the stick does not break', 'နှစ်ဦးနှစ်ဖက် မထိခိုက်အောင် ဖြေရှင်းခြင်း', 'Solving a problem without harming either side', 'မြွေကိုလည်း မသေစေ၊ တုတ်ကိုလည်း မကျိုးစေဘဲ ကိစ္စပြီးမြောက်အောင် လုပ်ခြင်းဖြစ်သည်။', 'Finishing the task with no loss to anyone.'],
  ['လေယူရာယိမ်း', 'Swaying with the wind', 'ကိုယ်ပိုင်ရပ်တည်ချက်မရှိဘဲ သူများအတိုင်း လိုက်ခြင်း', 'Having no stance of one’s own and following others', 'လေတိုက်ရာသို့ ယိမ်းသောအပင်ကဲ့သို့ အခြေအနေအလိုက် ပြောင်းလဲနေသူကို ဆိုလိုသည်။', 'Like a plant bending with every wind, a person with no firm position.'],
  ['စာမတတ်ပေမတတ်', 'Unable to read or write', 'စာပေပညာ မတတ်မြောက်ခြင်း', 'Being illiterate', 'စာရေးစာဖတ် မတတ်သူကို ဖော်ပြသော စကားဖြစ်သည်။', 'Describes someone who cannot read or write.'],
  ['သစ်တစ်ပင်ကောင်း ငှက်တစ်သောင်း နားနိုင်', 'One good tree shelters ten thousand birds', 'လူကောင်းတစ်ဦးသည် လူအများကို ကူညီနိုင်ခြင်း', 'One good person can shelter and help many', 'အရိပ်ကောင်းသော သစ်ပင်ကြီးတွင် ငှက်များစွာ နားနိုင်သကဲ့သို့ စေတနာကောင်းသူထံ လူအများ မှီခိုနိုင်သည်။', 'Like a great tree, a generous person gives refuge to many.'],
  ['ရွှေလမ်းငွေလမ်း ဖောက်ခြင်း', 'Paving a road of gold and silver', 'အနာဂတ်အတွက် ကောင်းမွန်သော လမ်းကြောင်း ဖန်တီးပေးခြင်း', 'Creating a bright path for the future', 'နောင်လာနောက်သားများအတွက် အခွင့်အလမ်းကောင်းများ ချန်ထားပေးခြင်းဖြစ်သည်။', 'Leaving good opportunities for those who come after.'],
  ['အမေ့အိမ်က ထမင်းဝိုင်း', 'The rice table at mother’s house', 'မိခင်၏ မေတ္တာနှင့် အိမ်အလွမ်း', 'A mother’s love and homesickness', 'မိခင်အိမ်ရှိ ထမင်းဝိုင်းသည် မေတ္တာအပြည့်ရှိသော နေရာကို ကိုယ်စားပြုသည်။', 'Mother’s table stands for a home full of love.'],
  ['ကျားကြောက်လို့ ရှင်ကြီးကိုး ရှင်ကြီးကျားထက်ဆိုး', 'Fearing the tiger, worshipping the spirit — the spirit is worse than the tiger', 'အကူအညီတောင်းသူက ပိုဆိုးနေခြင်း', 'The one you turn to for help is even worse', 'ကျားကိုကြောက်၍ ကိုးကွယ်သော ရှင်ကြီးက ကျားထက်ဆိုးသကဲ့သို့ အားကိုးမိသူက ပိုအန္တရာယ်များသည်။', 'The protector turned out more dangerous than the threat.'],
  ['လူအများကြား ငါးပိရည်', 'Fish paste among a crowd', 'လူအများကြားတွင် အထင်သေးခံရခြင်း', 'Being looked down on among many people', 'ငါးပိရည်ကဲ့သို့ အများကြားတွင် တန်ဖိုးမထားခံရခြင်းကို ဆိုလိုသည်။', 'Being treated as worthless in a crowd.'],
  ['တန်ရာတန်ကြေး', 'A fair price for the worth', 'အရာဝတ္ထု၏ တန်ဖိုးနှင့် ကိုက်ညီသော ဈေးနှုန်း', 'A price matching the true value', 'ပစ္စည်း၏ အရည်အသွေးနှင့် ထိုက်တန်သော ဈေးကို ဆိုလိုသည်။', 'The price an item truly deserves.'],
  ['စိတ်ထားကောင်းလျှင် ကံကောင်း', 'A good heart brings good luck', 'စိတ်ကောင်းထားသူသည် ကံကောင်းတတ်ခြင်း', 'Kind-hearted people attract good fortune', 'စေတနာကောင်းဖြင့် နေထိုင်သူအား ကောင်းသောအကျိုးများ ပြန်လာတတ်သည်။', 'Goodwill tends to return to those who practise it.'],
  ['ပညာရွှေအိုး လူမခိုး', 'Knowledge is a golden pot no one can steal', 'ပညာသည် မည်သူမျှ ခိုးယူ၍မရသော ဥစ္စာဖြစ်သည်', 'Knowledge is wealth that cannot be stolen', 'ရွှေအိုးကို ခိုးနိုင်သော်လည်း ခေါင်းထဲက ပညာကို မည်သူမျှ မခိုးနိုင်ပါ။', 'Gold can be stolen, but learning in your head cannot.'],
  ['အလုပ်ဟူသမျှ ဂုဏ်ရှိစွ', 'All work has dignity', 'မည်သည့်အလုပ်မဆို ဂုဏ်သိက္ခာရှိခြင်း', 'Every honest job is honourable', 'ရိုးသားစွာ လုပ်ကိုင်သော အလုပ်တိုင်းသည် လေးစားထိုက်သည်။', 'Any honest labour deserves respect.'],
  ['မေတ္တာထားလျှင် မေတ္တာရ', 'Give loving-kindness, receive loving-kindness', 'မေတ္တာပေးသူသည် မေတ္တာပြန်ရခြင်း', 'Kindness given is kindness returned', 'သူတစ်ပါးအပေါ် မေတ္တာထားလျှင် မိမိထံသို့လည်း မေတ္တာပြန်လာသည်။', 'Love shown to others comes back to you.'],
  ['ခရီးသွားလျှင် အဖော်ကောင်း', 'A good companion for the journey', 'ခရီးတွင် အဖော်ကောင်းရှိခြင်းသည် အရေးကြီးခြင်း', 'A good companion matters on a journey', 'ရှည်လျားသော ခရီးတွင် စိတ်ချရသော အဖော်ရှိလျှင် ခရီးသာယာသည်။', 'A trustworthy companion makes a long road pleasant.'],
  ['ရေစက်ရှိလျှင် ဆုံရ', 'If there is a water-drop bond, we shall meet', 'ကံပါလျှင် တွေ့ဆုံကြရခြင်း', 'Destiny brings people together', 'ရှေးရေစက် ပါလာလျှင် မည်မျှဝေးစေကာမူ ဆုံတွေ့ကြရသည်။', 'Those fated to meet will meet however far apart.'],
  ['စည်းကမ်းသည် လူ့တန်ဖိုး', 'Discipline is a person’s worth', 'စည်းကမ်းရှိခြင်းသည် လူတစ်ဦး၏ တန်ဖိုးဖြစ်သည်', 'Discipline defines a person’s value', 'စည်းကမ်းလိုက်နာသူသည် လေးစားခံရပြီး အောင်မြင်တတ်သည်။', 'A disciplined person earns respect and success.'],
  ['ကျေးဇူးသိတတ်သူ မင်္ဂလာရှိ', 'One who knows gratitude is blessed', 'ကျေးဇူးသိတတ်ခြင်းသည် မင်္ဂလာတစ်ပါးဖြစ်သည်', 'Gratitude is a blessing', 'ကျေးဇူးရှင်ကို မမေ့သူအား ကောင်းချီးများ ရရှိတတ်သည်။', 'Remembering benefactors brings blessings.'],
  ['တစ်နေ့တစ်လံ ပုဂံဘယ်ပြေး', 'A step a day — Bagan cannot run away', 'ဖြည်းဖြည်းချင်း ကြိုးစားလျှင် ပန်းတိုင်သို့ ရောက်နိုင်ခြင်း', 'Steady effort reaches any goal', 'နေ့တိုင်း တစ်လံစီ သွားလျှင် ပုဂံသို့ ရောက်သကဲ့သို့ စိတ်ရှည်ရှည် ကြိုးစားရမည်။', 'Walk a little daily and even Bagan is reached; patience wins.'],
  ['လက်တစ်ကမ်း အလှမ်း', 'Within an arm’s reach', 'အလွန်နီးကပ်သော အကွာအဝေး', 'Very close, within reach', 'လက်လှမ်းမီသော နေရာတွင် ရှိခြင်းကို ဆိုလိုသည်။', 'Something close enough to grasp.'],
  ['စကားချို နားဝင်ချို', 'Sweet words are sweet to hear', 'ချိုသာစွာ ပြောဆိုခြင်းသည် နားထောင်ရသူကို ကျေနပ်စေခြင်း', 'Gentle speech pleases the listener', 'နူးညံ့ချိုသာသော စကားသည် လူတို့၏ စိတ်ကို အေးချမ်းစေသည်။', 'Soft, sweet words soothe people’s hearts.'],
  ['အသိပညာ မျှဝေလျှင် တိုး', 'Knowledge grows when shared', 'ပညာကို မျှဝေလျှင် လျော့မသွားဘဲ တိုးပွားခြင်း', 'Sharing knowledge increases it', 'ဆရာသည် တပည့်ကို သင်ပေးလျှင် မိမိပညာလည်း ပိုမိုခိုင်မာလာသည်။', 'Teaching others strengthens your own learning.'],
  ['မိုးမရွာခင် ထီးပြင်', 'Prepare the umbrella before the rain', 'ကြိုတင်ပြင်ဆင်ထားရမည်', 'Prepare in advance', 'အခက်အခဲ မရောက်ခင် ကြိုတင်စီမံထားခြင်းသည် ပညာရှိတို့၏ အကျင့်ဖြစ်သည်။', 'Wise people prepare before trouble arrives.'],
  ['သွေးစည်းညီညွတ် အောင်မြင်ရ', 'Unity brings success', 'စည်းလုံးညီညွတ်လျှင် အောင်မြင်နိုင်ခြင်း', 'Working together leads to victory', 'လူအများ စုပေါင်းအားဖြင့် ကြီးမားသော အလုပ်များကိုပင် ပြီးမြောက်နိုင်သည်။', 'Combined strength can finish even great tasks.'],
  ['ရိုးသားခြင်းသည် အကောင်းဆုံးမူဝါဒ', 'Honesty is the best policy', 'ရိုးသားမှုသည် အကောင်းဆုံး လမ်းစဉ်ဖြစ်သည်', 'Honesty is the best way to live', 'လိမ်လည်ခြင်းထက် ရိုးသားစွာ နေထိုင်ခြင်းက ရေရှည်တွင် အကျိုးများသည်။', 'An honest life pays off in the long run.'],
  ['ကြိုးစားသူ အောင်မြင်ရ', 'The one who strives succeeds', 'ကြိုးစားအားထုတ်သူသည် အောင်မြင်မှုရရှိခြင်း', 'Effort leads to success', 'မလျှော့သော ဇွဲဖြင့် ကြိုးစားသူအား အောင်မြင်မှု စောင့်ကြိုနေသည်။', 'Persistent effort is rewarded with success.'],
  ['စိတ်ရှည်သူ အနိုင်ရ', 'The patient one wins', 'စိတ်ရှည်သည်းခံသူသည် နောက်ဆုံးတွင် အနိုင်ရခြင်း', 'Patience wins in the end', 'အလျင်စလိုမလုပ်ဘဲ စောင့်ဆိုင်းတတ်သူသည် အခွင့်ကောင်းကို ရတတ်သည်။', 'Those who wait calmly catch the right moment.'],
  ['ပျော်ရွှင်ခြင်းသည် ကျန်းမာရေး', 'Happiness is health', 'ပျော်ရွှင်စွာ နေထိုင်ခြင်းသည် ကျန်းမာရေးကို ကောင်းစေခြင်း', 'A happy mind keeps the body healthy', 'စိတ်ပျော်ရွှင်လျှင် ကိုယ်ခန္ဓာလည်း ကျန်းမာတတ်သည်။', 'A cheerful mind supports a healthy body.'],
  ['အိမ်နီးချင်းကောင်း ရတနာ', 'A good neighbour is a treasure', 'အိမ်နီးချင်းကောင်းရှိခြင်းသည် ရတနာတစ်ပါးကဲ့သို့ တန်ဖိုးရှိခြင်း', 'A good neighbour is as precious as a gem', 'အရေးကြုံလျှင် အနီးဆုံး အိမ်နီးချင်းက အရင်ဆုံး ကူညီနိုင်သည်။', 'In trouble, the nearest neighbour helps first.'],
];

export const PROVERBS: ProverbItem[] = RAW.map(
  ([proverbMy, proverbEn, meaningMy, meaningEn, explanationMy, explanationEn], i) => ({
    id: `proverb_${i + 1}`,
    proverbMy, proverbEn, meaningMy, meaningEn, explanationMy, explanationEn,
  }),
);
