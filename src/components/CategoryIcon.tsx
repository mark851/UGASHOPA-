import React from 'react';
import {
  Award,
  Baby,
  BedDouble,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  CircleDot,
  Crown,
  Droplets,
  Dumbbell,
  Feather,
  Footprints,
  Gamepad2,
  Gem,
  Gift,
  Glasses,
  Heart,
  HeartPulse,
  Home,
  KeyRound,
  Laptop,
  Layers,
  LayoutGrid,
  Link as LinkIcon,
  MapPin,
  Music,
  Package,
  PawPrint,
  Scissors,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Sun,
  Utensils,
  Wand2,
  Watch,
  Wrench,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, className = 'w-4 h-4' }) => {
  switch (name) {
    case 'Shirt':
      return <Shirt className={className} />;
    case 'Feather':
      return <Feather className={className} />;
    case 'Footprints':
      return <Footprints className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'Watch':
      return <Watch className={className} />;
    case 'Crown':
      return <Crown className={className} />;
    case 'Award':
      return <Award className={className} />;
    case 'Glasses':
      return <Glasses className={className} />;
    case 'Scissors':
      return <Scissors className={className} />;
    case 'Droplets':
      return <Droplets className={className} />;
    case 'Sun':
      return <Sun className={className} />;
    case 'Heart':
      return <Heart className={className} />;
    case 'Baby':
      return <Baby className={className} />;
    case 'Dumbbell':
      return <Dumbbell className={className} />;
    case 'Smartphone':
      return <Smartphone className={className} />;
    case 'Laptop':
      return <Laptop className={className} />;
    case 'Home':
      return <Home className={className} />;
    case 'KeyRound':
      return <KeyRound className={className} />;
    case 'MapPin':
      return <MapPin className={className} />;
    case 'BedDouble':
      return <BedDouble className={className} />;
    case 'Building2':
      return <Building2 className={className} />;
    case 'Utensils':
      return <Utensils className={className} />;
    case 'ShoppingBasket':
      return <ShoppingBasket className={className} />;
    case 'HeartPulse':
      return <HeartPulse className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    case 'Gamepad2':
      return <Gamepad2 className={className} />;
    case 'Car':
      return <Car className={className} />;
    case 'Wrench':
      return <Wrench className={className} />;
    case 'Music':
      return <Music className={className} />;
    case 'PawPrint':
      return <PawPrint className={className} />;
    case 'Gift':
      return <Gift className={className} />;
    case 'Layers':
      return <Layers className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    case 'ShoppingBag':
      return <ShoppingBag className={className} />;
    case 'Gem':
      return <Gem className={className} />;
    case 'CircleDot':
      return <CircleDot className={className} />;
    case 'Package':
      return <Package className={className} />;
    case 'Link':
      return <LinkIcon className={className} />;
    case 'Wand2':
      return <Wand2 className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
};
