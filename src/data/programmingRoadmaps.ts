
import type {
  ProgrammingLanguage,
  ProgrammingLanguageId,
  ProgrammingModule,
  ProgrammingDifficulty,
} from "../types/programming";

interface ModuleDefinition {
  id: string;
  title: string;
  difficulty: ProgrammingDifficulty;
  topics: string[];
}

function createModules(
  language: string,
  definitions: ModuleDefinition[]
): ProgrammingModule[] {
  let previousTopicId: string | null = null;

  return definitions.map((definition) => ({
    id: definition.id,
    title: definition.title,
    description: `Learn ${definition.title} in ${language}.`,
    difficulty: definition.difficulty,

    topics: definition.topics.map((title, index) => {
      const id = `${definition.id}-${index + 1}`;

      const prerequisites = previousTopicId
        ? [previousTopicId]
        : [];

      previousTopicId = id;

      return {
        id,
        title,
        description: `Understand and practice ${title}.`,
        difficulty: definition.difficulty,

        estimatedMinutes:
          definition.difficulty === "beginner"
            ? 30
            : definition.difficulty === "intermediate"
            ? 45
            : 60,

        prerequisites,

        youtubeQuery:
          `${language} ${title} programming tutorial`,
      };
    }),
  }));
}

// =====================================
// PYTHON
// =====================================

const pythonModules = createModules("Python", [
  {
    id: "fundamentals",
    title: "Python Fundamentals",
    difficulty: "beginner",
    topics: [
      "Introduction to Python",
      "Installation and Development Environment",
      "Python Syntax and Indentation",
      "Variables and Constants",
      "Data Types",
      "Input and Output",
      "Type Conversion",
      "Arithmetic Operators",
      "Comparison Operators",
      "Logical Operators",
      "Assignment Operators",
      "Strings and String Methods",
    ],
  },
  {
    id: "control-flow",
    title: "Control Flow",
    difficulty: "beginner",
    topics: [
      "If Statements",
      "If Else Statements",
      "Nested Conditions",
      "Match Case",
      "For Loops",
      "While Loops",
      "Range Function",
      "Break and Continue",
      "Nested Loops",
      "Pattern Programs",
    ],
  },
  {
    id: "data-structures",
    title: "Python Data Structures",
    difficulty: "intermediate",
    topics: [
      "Lists",
      "List Methods",
      "Tuples",
      "Sets",
      "Dictionaries",
      "Nested Collections",
      "List Comprehensions",
      "Dictionary Comprehensions",
      "Stacks and Queues",
    ],
  },
  {
    id: "functions",
    title: "Functions",
    difficulty: "intermediate",
    topics: [
      "Defining Functions",
      "Parameters and Arguments",
      "Return Values",
      "Default Arguments",
      "Keyword Arguments",
      "Args and Kwargs",
      "Variable Scope",
      "Lambda Functions",
      "Map Filter and Reduce",
      "Recursion",
    ],
  },
  {
    id: "oop",
    title: "Object-Oriented Programming",
    difficulty: "intermediate",
    topics: [
      "Classes and Objects",
      "Constructors",
      "Instance and Class Variables",
      "Instance and Static Methods",
      "Encapsulation",
      "Inheritance",
      "Polymorphism",
      "Abstraction",
      "Magic Methods",
    ],
  },
  {
    id: "files",
    title: "Files and Error Handling",
    difficulty: "intermediate",
    topics: [
      "Exception Handling",
      "Custom Exceptions",
      "Reading Files",
      "Writing Files",
      "CSV Files",
      "JSON Files",
      "Context Managers",
    ],
  },
  {
    id: "advanced",
    title: "Advanced Python",
    difficulty: "advanced",
    topics: [
      "Modules and Packages",
      "Virtual Environments",
      "Pip and Dependency Management",
      "Iterators",
      "Generators",
      "Decorators",
      "Closures",
      "Regular Expressions",
      "Type Hints",
      "Dataclasses",
      "Multithreading",
      "Multiprocessing",
      "Asynchronous Programming",
    ],
  },
  {
    id: "professional",
    title: "Professional Python Development",
    difficulty: "professional",
    topics: [
      "Debugging",
      "Unit Testing",
      "Logging",
      "Working with APIs",
      "Database Connectivity",
      "SQLite",
      "Git and Version Control",
      "Code Quality",
      "Python Project Structure",
      "Final Python Project",
    ],
  },
]);

// =====================================
// JAVA
// =====================================

const javaModules = createModules("Java", [
  {
    id: "fundamentals",
    title: "Java Fundamentals",
    difficulty: "beginner",
    topics: [
      "Introduction to Java",
      "JDK JRE and JVM",
      "Java Development Setup",
      "Java Program Structure",
      "Variables and Data Types",
      "Input and Output",
      "Operators",
      "Type Casting",
      "Strings",
    ],
  },
  {
    id: "control-flow",
    title: "Control Flow",
    difficulty: "beginner",
    topics: [
      "Conditional Statements",
      "Switch Statements",
      "For Loops",
      "While Loops",
      "Do While Loops",
      "Break and Continue",
      "Arrays",
      "Multidimensional Arrays",
    ],
  },
  {
    id: "methods",
    title: "Methods and Problem Solving",
    difficulty: "intermediate",
    topics: [
      "Methods",
      "Parameters and Return Values",
      "Method Overloading",
      "Static Methods",
      "Recursion",
      "StringBuilder",
    ],
  },
  {
    id: "oop",
    title: "Object-Oriented Programming",
    difficulty: "intermediate",
    topics: [
      "Classes and Objects",
      "Constructors",
      "Access Modifiers",
      "Encapsulation",
      "Inheritance",
      "Method Overriding",
      "Polymorphism",
      "Abstract Classes",
      "Interfaces",
      "Packages",
    ],
  },
  {
    id: "collections",
    title: "Collections Framework",
    difficulty: "intermediate",
    topics: [
      "ArrayList",
      "LinkedList",
      "HashSet",
      "TreeSet",
      "HashMap",
      "TreeMap",
      "Queue",
      "Stack",
      "Iterators",
      "Generics",
    ],
  },
  {
    id: "advanced",
    title: "Advanced Java",
    difficulty: "advanced",
    topics: [
      "Exception Handling",
      "File Handling",
      "Lambda Expressions",
      "Functional Interfaces",
      "Stream API",
      "Multithreading",
      "Synchronization",
      "Concurrency",
      "JDBC",
    ],
  },
  {
    id: "professional",
    title: "Professional Java Development",
    difficulty: "professional",
    topics: [
      "JUnit Testing",
      "Maven",
      "Gradle",
      "Design Patterns",
      "REST APIs",
      "Spring Fundamentals",
      "Final Java Project",
    ],
  },
]);

// =====================================
// C
// =====================================

const cModules = createModules("C", [
  {
    id: "fundamentals",
    title: "C Fundamentals",
    difficulty: "beginner",
    topics: [
      "Introduction to C",
      "Compiler and Development Setup",
      "C Program Structure",
      "Variables",
      "Data Types",
      "Constants",
      "Printf and Scanf",
      "Operators",
      "Type Conversion",
    ],
  },
  {
    id: "control-flow",
    title: "Control Flow",
    difficulty: "beginner",
    topics: [
      "If Else Statements",
      "Switch Statements",
      "For Loops",
      "While Loops",
      "Do While Loops",
      "Break and Continue",
      "Pattern Programs",
    ],
  },
  {
    id: "functions",
    title: "Functions and Arrays",
    difficulty: "intermediate",
    topics: [
      "Functions",
      "Function Parameters",
      "Recursion",
      "Scope and Storage Classes",
      "Arrays",
      "Multidimensional Arrays",
      "Strings",
      "String Functions",
    ],
  },
  {
    id: "pointers",
    title: "Pointers and Memory",
    difficulty: "intermediate",
    topics: [
      "Pointer Fundamentals",
      "Pointer Arithmetic",
      "Pointers and Arrays",
      "Pointers to Functions",
      "Double Pointers",
      "Malloc and Calloc",
      "Realloc and Free",
      "Memory Safety",
    ],
  },
  {
    id: "structures",
    title: "Structures and Data Structures",
    difficulty: "advanced",
    topics: [
      "Structures",
      "Unions",
      "Enumerations",
      "Typedef",
      "Linked Lists",
      "Stacks",
      "Queues",
      "Trees",
    ],
  },
  {
    id: "professional",
    title: "Advanced C Development",
    difficulty: "professional",
    topics: [
      "File Handling",
      "Preprocessor Directives",
      "Header Files",
      "Bitwise Operations",
      "Debugging",
      "Makefiles",
      "Final C Project",
    ],
  },
]);

// =====================================
// C++
// =====================================

const cppModules = createModules("C++", [
  {
    id: "fundamentals",
    title: "C++ Fundamentals",
    difficulty: "beginner",
    topics: [
      "Introduction to C++",
      "Development Environment",
      "Variables and Data Types",
      "Input and Output",
      "Operators",
      "Conditions",
      "Loops",
      "Arrays",
      "Strings",
      "Functions",
    ],
  },
  {
    id: "memory",
    title: "Memory and References",
    difficulty: "intermediate",
    topics: [
      "Pointers",
      "References",
      "Dynamic Memory Allocation",
      "Const Correctness",
      "Memory Management",
      "Smart Pointers",
      "RAII",
    ],
  },
  {
    id: "oop",
    title: "Object-Oriented Programming",
    difficulty: "intermediate",
    topics: [
      "Classes and Objects",
      "Constructors and Destructors",
      "Encapsulation",
      "Inheritance",
      "Polymorphism",
      "Virtual Functions",
      "Abstract Classes",
      "Operator Overloading",
      "Copy and Move Semantics",
    ],
  },
  {
    id: "stl",
    title: "Standard Template Library",
    difficulty: "advanced",
    topics: [
      "Function Templates",
      "Class Templates",
      "Vectors",
      "Lists",
      "Deque",
      "Stacks and Queues",
      "Sets",
      "Maps",
      "Unordered Containers",
      "Iterators",
      "STL Algorithms",
    ],
  },
  {
    id: "advanced",
    title: "Modern C++",
    difficulty: "advanced",
    topics: [
      "Lambda Expressions",
      "Auto and Decltype",
      "Exception Handling",
      "Move Semantics",
      "Multithreading",
      "Concurrency",
      "Concepts",
      "Ranges",
    ],
  },
  {
    id: "professional",
    title: "Professional C++ Development",
    difficulty: "professional",
    topics: [
      "File Handling",
      "Debugging",
      "CMake",
      "Unit Testing",
      "Performance Optimization",
      "Final C++ Project",
    ],
  },
]);

// =====================================
// JAVASCRIPT
// =====================================

const javascriptModules = createModules(
  "JavaScript",
  [
    {
      id: "fundamentals",
      title: "JavaScript Fundamentals",
      difficulty: "beginner",
      topics: [
        "Introduction to JavaScript",
        "Development Environment",
        "Variables",
        "Data Types",
        "Operators",
        "Type Conversion",
        "Conditional Statements",
        "Loops",
        "Strings",
        "Arrays",
        "Objects",
      ],
    },
    {
      id: "functions",
      title: "Functions and Core Concepts",
      difficulty: "intermediate",
      topics: [
        "Functions",
        "Arrow Functions",
        "Scope",
        "Hoisting",
        "Closures",
        "Callbacks",
        "Higher Order Functions",
        "Destructuring",
        "Spread and Rest Operators",
        "Array Methods",
      ],
    },
    {
      id: "dom",
      title: "DOM and Browser Programming",
      difficulty: "intermediate",
      topics: [
        "Document Object Model",
        "DOM Selectors",
        "DOM Manipulation",
        "Event Listeners",
        "Event Bubbling",
        "Event Delegation",
        "Form Validation",
        "Local Storage",
        "Session Storage",
      ],
    },
    {
      id: "async",
      title: "Asynchronous JavaScript",
      difficulty: "advanced",
      topics: [
        "Event Loop",
        "Promises",
        "Async and Await",
        "Fetch API",
        "REST APIs",
        "Error Handling",
        "Promise Combinators",
      ],
    },
    {
      id: "advanced",
      title: "Advanced JavaScript",
      difficulty: "advanced",
      topics: [
        "Prototypes",
        "Classes",
        "Inheritance",
        "Modules",
        "Iterators",
        "Generators",
        "Regular Expressions",
        "Memory Management",
      ],
    },
    {
      id: "professional",
      title: "Professional JavaScript",
      difficulty: "professional",
      topics: [
        "Node.js Fundamentals",
        "NPM",
        "Debugging",
        "Testing",
        "Browser Security",
        "Performance Optimization",
        "Final JavaScript Project",
      ],
    },
  ]
);

// =====================================
// TYPESCRIPT
// =====================================

const typescriptModules = createModules(
  "TypeScript",
  [
    {
      id: "fundamentals",
      title: "TypeScript Fundamentals",
      difficulty: "beginner",
      topics: [
        "Introduction to TypeScript",
        "TypeScript Setup",
        "Primitive Types",
        "Type Inference",
        "Arrays",
        "Tuples",
        "Functions",
        "Object Types",
      ],
    },
    {
      id: "type-system",
      title: "Type System",
      difficulty: "intermediate",
      topics: [
        "Interfaces",
        "Type Aliases",
        "Union Types",
        "Intersection Types",
        "Literal Types",
        "Type Narrowing",
        "Type Guards",
        "Optional Properties",
        "Readonly Properties",
      ],
    },
    {
      id: "oop",
      title: "Object-Oriented TypeScript",
      difficulty: "intermediate",
      topics: [
        "Classes",
        "Constructors",
        "Access Modifiers",
        "Inheritance",
        "Abstract Classes",
        "Implementing Interfaces",
      ],
    },
    {
      id: "advanced",
      title: "Advanced TypeScript",
      difficulty: "advanced",
      topics: [
        "Generics",
        "Generic Constraints",
        "Utility Types",
        "Mapped Types",
        "Conditional Types",
        "Indexed Access Types",
        "Keyof and Typeof",
        "Template Literal Types",
        "Declaration Files",
      ],
    },
    {
      id: "professional",
      title: "Professional TypeScript",
      difficulty: "professional",
      topics: [
        "TypeScript Configuration",
        "Modules",
        "React with TypeScript",
        "API Type Safety",
        "Testing",
        "Runtime Validation",
        "Final TypeScript Project",
      ],
    },
  ]
);

// =====================================
// HTML
// =====================================

const htmlModules = createModules("HTML", [
  {
    id: "fundamentals",
    title: "HTML Fundamentals",
    difficulty: "beginner",
    topics: [
      "Introduction to HTML",
      "HTML Document Structure",
      "Elements and Tags",
      "Attributes",
      "Headings and Paragraphs",
      "Text Formatting",
      "Links",
      "Images",
      "Lists",
      "Tables",
    ],
  },
  {
    id: "forms",
    title: "Forms and User Input",
    difficulty: "intermediate",
    topics: [
      "HTML Forms",
      "Input Types",
      "Labels",
      "Buttons",
      "Select and Options",
      "Textarea",
      "Form Validation",
      "Fieldset and Legend",
    ],
  },
  {
    id: "semantic",
    title: "Semantic HTML",
    difficulty: "intermediate",
    topics: [
      "Semantic Elements",
      "Header and Footer",
      "Navigation",
      "Main and Section",
      "Articles and Aside",
      "Accessible HTML",
    ],
  },
  {
    id: "advanced",
    title: "Advanced HTML",
    difficulty: "advanced",
    topics: [
      "Audio and Video",
      "Iframes",
      "Responsive Images",
      "SVG",
      "Canvas",
      "Metadata",
      "SEO Fundamentals",
      "ARIA Fundamentals",
    ],
  },
  {
    id: "professional",
    title: "Professional HTML",
    difficulty: "professional",
    topics: [
      "Web Accessibility",
      "HTML Validation",
      "Performance Fundamentals",
      "Portfolio Page",
      "Final HTML Project",
    ],
  },
]);

// =====================================
// CSS
// =====================================

const cssModules = createModules("CSS", [
  {
    id: "fundamentals",
    title: "CSS Fundamentals",
    difficulty: "beginner",
    topics: [
      "Introduction to CSS",
      "CSS Syntax",
      "Selectors",
      "Colors",
      "Units",
      "Typography",
      "Backgrounds",
      "Borders",
      "Box Model",
      "Margin and Padding",
      "Cascade and Specificity",
    ],
  },
  {
    id: "layout",
    title: "CSS Layout",
    difficulty: "intermediate",
    topics: [
      "Display Properties",
      "Positioning",
      "Z Index",
      "Overflow",
      "Flexbox",
      "CSS Grid",
      "Alignment",
      "Responsive Design",
      "Media Queries",
      "Container Queries",
    ],
  },
  {
    id: "animations",
    title: "Visual Effects and Animation",
    difficulty: "intermediate",
    topics: [
      "Pseudo Classes",
      "Pseudo Elements",
      "Gradients",
      "Shadows",
      "Transforms",
      "Transitions",
      "Keyframe Animations",
      "3D Transformations",
      "Filters",
    ],
  },
  {
    id: "advanced",
    title: "Advanced CSS",
    difficulty: "advanced",
    topics: [
      "CSS Custom Properties",
      "CSS Functions",
      "Clamp",
      "Modern Selectors",
      "CSS Nesting",
      "Cascade Layers",
      "Subgrid",
      "Scroll Snap",
      "Reduced Motion",
    ],
  },
  {
    id: "professional",
    title: "Professional CSS",
    difficulty: "professional",
    topics: [
      "Design Systems",
      "Dark and Light Themes",
      "Accessible Interfaces",
      "CSS Architecture",
      "Performance Optimization",
      "Animated Portfolio",
      "Final CSS Project",
    ],
  },
]);

// =====================================
// SQL
// =====================================

const sqlModules = createModules("SQL", [
  {
    id: "fundamentals",
    title: "Database Fundamentals",
    difficulty: "beginner",
    topics: [
      "Introduction to Databases",
      "Relational Databases",
      "Tables Rows and Columns",
      "SQL Data Types",
      "Create Database",
      "Create Table",
      "Primary Keys",
      "Foreign Keys",
      "Constraints",
    ],
  },
  {
    id: "queries",
    title: "SQL Queries",
    difficulty: "beginner",
    topics: [
      "SELECT",
      "INSERT",
      "UPDATE",
      "DELETE",
      "WHERE",
      "ORDER BY",
      "DISTINCT",
      "LIKE",
      "BETWEEN and IN",
      "NULL Values",
    ],
  },
  {
    id: "aggregation",
    title: "Aggregation and Relationships",
    difficulty: "intermediate",
    topics: [
      "Aggregate Functions",
      "GROUP BY",
      "HAVING",
      "INNER JOIN",
      "LEFT JOIN",
      "RIGHT JOIN",
      "FULL OUTER JOIN",
      "Self Join",
      "Subqueries",
      "UNION",
    ],
  },
  {
    id: "advanced",
    title: "Advanced SQL",
    difficulty: "advanced",
    topics: [
      "Views",
      "Indexes",
      "Common Table Expressions",
      "Recursive CTEs",
      "Window Functions",
      "Stored Procedures",
      "Triggers",
      "Transactions",
      "ACID Properties",
    ],
  },
  {
    id: "professional",
    title: "Database Engineering",
    difficulty: "professional",
    topics: [
      "Database Normalization",
      "Schema Design",
      "Query Optimization",
      "Execution Plans",
      "Database Security",
      "Backup and Recovery",
      "Final Database Project",
    ],
  },
]);

// =====================================
// LANGUAGE CATALOG
// =====================================

export const programmingLanguages:
  ProgrammingLanguage[] = [
    {
      id: "python",
      name: "Python",
      symbol: "Py",
      color: "#3776ab",
      description:
        "Master Python from fundamentals to professional development.",
      modules: pythonModules,
    },
    {
      id: "java",
      name: "Java",
      symbol: "JV",
      color: "#f89820",
      description:
        "Learn object-oriented and enterprise programming.",
      modules: javaModules,
    },
    {
      id: "c",
      name: "C",
      symbol: "C",
      color: "#659ad2",
      description:
        "Build strong programming and memory management fundamentals.",
      modules: cModules,
    },
    {
      id: "cpp",
      name: "C++",
      symbol: "C++",
      color: "#00599c",
      description:
        "Learn high-performance and modern systems programming.",
      modules: cppModules,
    },
    {
      id: "javascript",
      name: "JavaScript",
      symbol: "JS",
      color: "#eab308",
      description:
        "Master interactive and modern web programming.",
      modules: javascriptModules,
    },
    {
      id: "typescript",
      name: "TypeScript",
      symbol: "TS",
      color: "#3178c6",
      description:
        "Build reliable applications with type-safe JavaScript.",
      modules: typescriptModules,
    },
    {
      id: "html",
      name: "HTML",
      symbol: "HTML",
      color: "#e34f26",
      description:
        "Create semantic and accessible web structures.",
      modules: htmlModules,
    },
    {
      id: "css",
      name: "CSS",
      symbol: "CSS",
      color: "#1572b6",
      description:
        "Master responsive layouts, design and web animations.",
      modules: cssModules,
    },
    {
      id: "sql",
      name: "SQL",
      symbol: "SQL",
      color: "#64748b",
      description:
        "Learn relational databases and advanced data queries.",
      modules: sqlModules,
    },
  ];

// =====================================
// ROADMAP UTILITIES
// =====================================

export function getProgrammingLanguage(
  languageId: string
): ProgrammingLanguage | undefined {
  return programmingLanguages.find(
    (language) => language.id === languageId
  );
}

export function getProgrammingTopics(
  languageId: ProgrammingLanguageId
) {
  const language =
    getProgrammingLanguage(languageId);

  return language
    ? language.modules.flatMap(
        (module) => module.topics
      )
    : [];
}

export function getProgrammingTopicCount(
  languageId: ProgrammingLanguageId
): number {
  return getProgrammingTopics(languageId).length;
}

export function getProgrammingTopic(
  languageId: ProgrammingLanguageId,
  topicId: string
) {
  return getProgrammingTopics(languageId).find(
    (topic) => topic.id === topicId
  );
}
