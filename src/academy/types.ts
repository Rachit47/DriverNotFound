export type FidelityKind =
  | 'real-physics'
  | 'real-algorithm'
  | 'teaching-model'
  | 'simplified-model'
  | 'illustration';

export type BenchFidelity = 'real-algorithm' | 'simplified-model' | 'illustration';

export interface FormulaSymbol {
  symbolLatex: string;
  name: string;
  meaning: string;
  unit: string;
  color: string;
}

export interface WorkedExampleStep {
  stepTitle: string;
  explanation: string;
  mathLatex?: string;
}

export interface WorkedExample {
  title: string;
  scenario: string;
  given: string[];
  find: string;
  steps: WorkedExampleStep[];
  result: string;
  sanityCheck: string;
}

export interface CheckActivity {
  type: 'mcq' | 'predict' | 'spot-mistake';
  prompt: string;
  options: {
    label: string;
    isCorrect: boolean;
    feedback: string;
  }[];
  hint: string;
}

export interface DeepLessonContent {
  whyItMatters: string;
  fidelity: FidelityKind;
  fidelityNote: string;
  startFromWhatYouKnow: string[];
  animatedDiagramId: string;
  stepByStepTerms: {
    simpleIdea: string;
    whyNeeded: string;
    everydayExample: string;
    formalName: string;
  }[];
  workedExamples: WorkedExample[];
  formula: {
    problemSolved: string;
    latex: string;
    plainReading: string;
    symbols: FormulaSymbol[];
    assumptions: string;
    liveLinkNote: string;
  };
  experimentGuide: {
    whatControlsDo: { controlId: string; effect: string }[];
    whatToWatch: string;
    takeaway: string;
  };
  commonMistakes: { myth: string; reality: string }[];
  checks: CheckActivity[];
  nextLessonBridge: string;
}
