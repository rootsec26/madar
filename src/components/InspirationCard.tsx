"use client";

export const InspirationCard = () => {
  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-teal-900 via-teal-950 to-slate-900 rounded-2xl p-4 md:p-6 border border-teal-700/30 h-full w-full max-w-full box-border min-h-[200px]">
      {/* Mountain Silhouette */}
      <div className="absolute bottom-0 left-0 right-0 h-24 overflow-hidden">
        <svg
          viewBox="0 0 400 100"
          className="w-full h-full"
          preserveAspectRatio="none"
        >
          <polygon
            points="0,100 50,40 100,70 150,20 200,55 250,10 300,50 350,30 400,60 400,100"
            fill="rgba(20, 184, 166, 0.1)"
          />
          <polygon
            points="0,100 30,60 80,80 130,35 180,65 230,25 280,55 330,40 380,70 400,100"
            fill="rgba(20, 184, 166, 0.07)"
          />
        </svg>
      </div>

      {/* Flag */}
      <div className="absolute top-4 left-4 text-2xl">🏔️</div>

      {/* Content */}
      <div className="relative z-10 flex flex-col justify-center h-full">
        <div className="inline-flex items-center gap-2 mb-3">
          <span className="text-lg">🚩</span>
          <span className="text-xs font-medium text-teal-300/80 bg-teal-500/10 px-2 py-0.5 rounded-full">
            قمة الإنجاز
          </span>
        </div>
        <blockquote className="text-white/90 text-sm leading-relaxed font-medium">
          &ldquo;الإنجاز هو محصلة التحضير والفرصة والعمل&rdquo;
        </blockquote>
        <p className="text-teal-300/60 text-xs mt-3">— مقولة تحفيزية</p>
      </div>

      {/* Subtle glow */}
      <div className="absolute -top-12 -left-12 w-32 h-32 bg-teal-500/10 rounded-full blur-3xl" />
    </div>
  );
};
