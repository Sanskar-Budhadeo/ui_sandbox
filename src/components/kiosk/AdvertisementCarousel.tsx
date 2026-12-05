import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Advertisement {
  title: string;
  description: string;
  image?: string;
}

interface AdvertisementCarouselProps {
  advertisements: Advertisement[];
  autoPlayInterval?: number;
}

export const AdvertisementCarousel = ({
  advertisements,
  autoPlayInterval = 5000,
}: AdvertisementCarouselProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (advertisements.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % advertisements.length);
    }, autoPlayInterval);
    return () => clearInterval(timer);
  }, [advertisements.length, autoPlayInterval]);

  const goToNext = () =>
    setCurrentIndex((prev) => (prev + 1) % advertisements.length);
  const goToPrevious = () =>
    setCurrentIndex(
      (prev) => (prev - 1 + advertisements.length) % advertisements.length
    );

  if (advertisements.length === 0) return null;
  const multi = advertisements.length > 1;

  return (
    <div className="relative w-full h-full bg-card rounded-lg overflow-hidden border">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, x: 60 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -60 }}
          transition={{ duration: 0.4 }}
          className="w-full h-full flex flex-row items-center gap-3 sm:gap-4 px-10 sm:px-14 py-2"
        >
          {advertisements[currentIndex].image && (
            <div className="shrink-0 w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-xl sm:text-2xl md:text-3xl leading-none">
                {advertisements[currentIndex].image}
              </span>
            </div>
          )}
          <div className="min-w-0 flex-1 text-left">
            <h3 className="text-sm sm:text-base md:text-lg font-bold text-foreground truncate">
              {advertisements[currentIndex].title}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2">
              {advertisements[currentIndex].description}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>

      {multi && (
        <>
          <button
            onClick={goToPrevious}
            className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background p-1.5 rounded-full transition-colors"
            aria-label="Previous advertisement"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button
            onClick={goToNext}
            className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background p-1.5 rounded-full transition-colors"
            aria-label="Next advertisement"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1.5">
            {advertisements.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`h-1.5 rounded-full transition-all ${
                  index === currentIndex
                    ? 'bg-primary w-5'
                    : 'bg-muted-foreground/30 w-1.5'
                }`}
                aria-label={`Go to advertisement ${index + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
